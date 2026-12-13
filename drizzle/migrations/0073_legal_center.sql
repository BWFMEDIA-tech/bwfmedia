CREATE TABLE public.legal_documents (
  slug text PRIMARY KEY CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 80),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 160),
  category text NOT NULL CHECK (category IN ('general','artist','monetization','arena','copyright')),
  summary text NOT NULL DEFAULT '',
  external_path text,
  sort_order integer NOT NULL DEFAULT 0,
  requires_acceptance boolean NOT NULL DEFAULT false,
  published_version integer,
  review_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT (slug, title, category, summary, external_path, sort_order, requires_acceptance, published_version, updated_at)
  ON public.legal_documents TO anon, authenticated;
GRANT ALL ON public.legal_documents TO service_role;
ALTER TABLE public.legal_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Published legal documents are public" ON public.legal_documents
  FOR SELECT TO anon, authenticated USING (published_version IS NOT NULL);

CREATE TABLE public.legal_document_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_slug text NOT NULL REFERENCES public.legal_documents(slug) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version >= 1),
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  effective_date date,
  change_note text NOT NULL DEFAULT '',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  UNIQUE (document_slug, version)
);
GRANT SELECT ON public.legal_document_versions TO anon, authenticated;
GRANT ALL ON public.legal_document_versions TO service_role;
ALTER TABLE public.legal_document_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Published legal versions are public" ON public.legal_document_versions
  FOR SELECT TO anon, authenticated
  USING (published_at IS NOT NULL AND document_slug IN (SELECT slug FROM public.legal_documents WHERE published_version IS NOT NULL));

CREATE TABLE public.legal_acceptances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  document_slug text NOT NULL REFERENCES public.legal_documents(slug) ON DELETE RESTRICT,
  document_version integer NOT NULL,
  document_title text NOT NULL,
  consent_method text NOT NULL CHECK (consent_method IN ('button','checkbox','signup','checkout','onboarding')),
  accepted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, document_slug, document_version)
);
CREATE INDEX legal_acceptances_slug_idx ON public.legal_acceptances (document_slug, document_version);
GRANT SELECT ON public.legal_acceptances TO authenticated;
GRANT ALL ON public.legal_acceptances TO service_role;
ALTER TABLE public.legal_acceptances ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members and admins read acceptance records" ON public.legal_acceptances
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE FUNCTION public.legal_require_admin() RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
  END IF;
  RETURN auth.uid();
END $$;

CREATE FUNCTION public.accept_legal_document(_slug text, _method text DEFAULT 'button') RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE d public.legal_documents%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to accept this document' USING ERRCODE = '42501'; END IF;
  SELECT * INTO d FROM public.legal_documents WHERE slug = _slug;
  IF NOT FOUND OR d.published_version IS NULL THEN
    RAISE EXCEPTION 'This document is not published and cannot be accepted';
  END IF;
  INSERT INTO public.legal_acceptances(user_id, document_slug, document_version, document_title, consent_method)
  VALUES (auth.uid(), d.slug, d.published_version, d.title, _method)
  ON CONFLICT (user_id, document_slug, document_version) DO NOTHING;
  RETURN d.published_version;
END $$;

CREATE FUNCTION public.get_my_legal_status() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'slug', d.slug, 'title', d.title, 'current_version', d.published_version,
    'requires_acceptance', d.requires_acceptance,
    'accepted_version', a.v, 'accepted_at', a.at) ORDER BY d.sort_order), '[]'::jsonb)
  FROM public.legal_documents d
  LEFT JOIN LATERAL (
    SELECT max(document_version) AS v, max(accepted_at) AS at FROM public.legal_acceptances
    WHERE user_id = auth.uid() AND document_slug = d.slug) a ON true
  WHERE auth.uid() IS NOT NULL AND d.published_version IS NOT NULL AND (d.requires_acceptance OR a.v IS NOT NULL)
$$;

CREATE FUNCTION public.admin_list_legal_documents() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.legal_require_admin();
  RETURN (SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'slug', d.slug, 'title', d.title, 'category', d.category, 'summary', d.summary,
    'external_path', d.external_path, 'sort_order', d.sort_order,
    'requires_acceptance', d.requires_acceptance, 'published_version', d.published_version,
    'latest_version', v.version, 'effective_date', v.effective_date, 'updated_at', d.updated_at,
    'has_review_notes', d.review_notes <> '',
    'accepted_current', (SELECT count(*) FROM public.legal_acceptances a WHERE a.document_slug = d.slug AND a.document_version = d.published_version),
    'needs_reaccept', (SELECT count(*) FROM (SELECT user_id FROM public.legal_acceptances a WHERE a.document_slug = d.slug
        GROUP BY user_id HAVING max(document_version) < d.published_version) p)
  ) ORDER BY d.sort_order, d.title), '[]'::jsonb)
  FROM public.legal_documents d
  LEFT JOIN LATERAL (SELECT version, effective_date FROM public.legal_document_versions
     WHERE document_slug = d.slug ORDER BY version DESC LIMIT 1) v ON true);
END $$;

CREATE FUNCTION public.admin_get_legal_document(_slug text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.legal_require_admin();
  RETURN (SELECT jsonb_build_object(
    'slug', d.slug, 'title', d.title, 'category', d.category, 'summary', d.summary,
    'external_path', d.external_path, 'requires_acceptance', d.requires_acceptance,
    'published_version', d.published_version, 'review_notes', d.review_notes,
    'versions', (SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'version', v.version, 'title', v.title, 'body', v.body, 'effective_date', v.effective_date,
        'change_note', v.change_note, 'created_at', v.created_at, 'published_at', v.published_at) ORDER BY v.version DESC), '[]'::jsonb)
      FROM public.legal_document_versions v WHERE v.document_slug = d.slug),
    'acceptances', (SELECT COALESCE(jsonb_agg(x), '[]'::jsonb) FROM (
        SELECT jsonb_build_object('user_id', a.user_id, 'name', COALESCE(p.display_name, 'Member'),
          'version', a.document_version, 'method', a.consent_method, 'accepted_at', a.accepted_at,
          'current', a.document_version = d.published_version) AS x
        FROM public.legal_acceptances a LEFT JOIN public.profiles p ON p.id = a.user_id
        WHERE a.document_slug = d.slug ORDER BY a.accepted_at DESC LIMIT 200) s))
  FROM public.legal_documents d WHERE d.slug = _slug);
END $$;

CREATE FUNCTION public.admin_save_legal_draft(
  _slug text, _title text, _category text, _summary text, _body text,
  _effective_date date, _change_note text, _requires_acceptance boolean, _review_notes text
) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE actor uuid := public.legal_require_admin(); d public.legal_documents%ROWTYPE; latest public.legal_document_versions%ROWTYPE; ver integer;
BEGIN
  IF length(trim(COALESCE(_title, ''))) = 0 THEN RAISE EXCEPTION 'A title is required'; END IF;
  SELECT * INTO d FROM public.legal_documents WHERE slug = _slug FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.legal_documents(slug, title, category, summary, requires_acceptance, review_notes, sort_order)
    VALUES (_slug, trim(_title), _category, COALESCE(_summary, ''), COALESCE(_requires_acceptance, false), COALESCE(_review_notes, ''),
      (SELECT COALESCE(max(sort_order), 0) + 10 FROM public.legal_documents));
  ELSE
    UPDATE public.legal_documents SET category = _category, summary = COALESCE(_summary, ''),
      requires_acceptance = COALESCE(_requires_acceptance, false), review_notes = COALESCE(_review_notes, ''),
      title = CASE WHEN published_version IS NULL THEN trim(_title) ELSE title END, updated_at = now()
    WHERE slug = _slug;
    IF d.external_path IS NOT NULL THEN RETURN d.published_version; END IF;
  END IF;
  SELECT * INTO latest FROM public.legal_document_versions WHERE document_slug = _slug ORDER BY version DESC LIMIT 1;
  IF FOUND AND latest.published_at IS NULL THEN
    ver := latest.version;
    UPDATE public.legal_document_versions SET title = trim(_title), body = COALESCE(_body, ''), effective_date = _effective_date,
      change_note = COALESCE(_change_note, ''), created_by = actor, created_at = now() WHERE id = latest.id;
  ELSE
    ver := COALESCE(latest.version, 0) + 1;
    INSERT INTO public.legal_document_versions(document_slug, version, title, body, effective_date, change_note, created_by)
    VALUES (_slug, ver, trim(_title), COALESCE(_body, ''), _effective_date, COALESCE(_change_note, ''), actor);
  END IF;
  INSERT INTO public.admin_audit_log(actor_id, action, category, target_type, target_id, summary, metadata)
  VALUES (actor, 'legal.save_draft', 'admin', 'legal_document', _slug, 'Saved draft of ' || trim(_title), jsonb_build_object('version', ver));
  RETURN ver;
END $$;

CREATE FUNCTION public.admin_publish_legal_document(_slug text) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE actor uuid := public.legal_require_admin(); d public.legal_documents%ROWTYPE; latest public.legal_document_versions%ROWTYPE;
BEGIN
  SELECT * INTO d FROM public.legal_documents WHERE slug = _slug FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Document not found'; END IF;
  SELECT * INTO latest FROM public.legal_document_versions WHERE document_slug = _slug ORDER BY version DESC LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'Save a version before publishing'; END IF;
  IF d.external_path IS NULL AND length(trim(latest.body)) = 0 THEN RAISE EXCEPTION 'The document has no text to publish'; END IF;
  IF latest.effective_date IS NULL THEN RAISE EXCEPTION 'Set an effective date before publishing'; END IF;
  UPDATE public.legal_document_versions SET published_at = COALESCE(published_at, now()) WHERE id = latest.id;
  UPDATE public.legal_documents SET published_version = latest.version, title = latest.title, updated_at = now() WHERE slug = _slug;
  INSERT INTO public.admin_audit_log(actor_id, action, category, target_type, target_id, summary, metadata)
  VALUES (actor, 'legal.publish', 'admin', 'legal_document', _slug, 'Published ' || latest.title, jsonb_build_object('version', latest.version));
  RETURN latest.version;
END $$;

CREATE FUNCTION public.admin_unpublish_legal_document(_slug text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE actor uuid := public.legal_require_admin(); t text;
BEGIN
  UPDATE public.legal_documents SET published_version = NULL, updated_at = now() WHERE slug = _slug RETURNING title INTO t;
  IF t IS NULL THEN RAISE EXCEPTION 'Document not found'; END IF;
  INSERT INTO public.admin_audit_log(actor_id, action, category, target_type, target_id, summary)
  VALUES (actor, 'legal.unpublish', 'admin', 'legal_document', _slug, 'Unpublished ' || t);
END $$;

REVOKE EXECUTE ON FUNCTION public.legal_require_admin(), public.accept_legal_document(text, text), public.get_my_legal_status(),
  public.admin_list_legal_documents(), public.admin_get_legal_document(text),
  public.admin_save_legal_draft(text, text, text, text, text, date, text, boolean, text),
  public.admin_publish_legal_document(text), public.admin_unpublish_legal_document(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.legal_require_admin(), public.accept_legal_document(text, text), public.get_my_legal_status(),
  public.admin_list_legal_documents(), public.admin_get_legal_document(text),
  public.admin_save_legal_draft(text, text, text, text, text, date, text, boolean, text),
  public.admin_publish_legal_document(text), public.admin_unpublish_legal_document(text) TO authenticated, service_role;

-- Existing policies stay on their current pages; listed here as published.
INSERT INTO public.legal_documents(slug, title, category, summary, external_path, sort_order, published_version) VALUES
 ('terms', 'Terms of Service', 'general', 'The main agreement for using Tunevio.', '/terms', 10, 1),
 ('privacy', 'Privacy Policy', 'general', 'What information Tunevio collects and how it is used.', '/privacy', 20, 1),
 ('acceptable-use', 'Acceptable Use Policy', 'general', 'What is and is not allowed on Tunevio.', '/acceptable-use', 30, 1),
 ('cookie-policy', 'Cookie Policy', 'general', 'How Tunevio uses cookies and similar technology.', '/cookie-policy', 40, 1),
 ('refund-policy', 'Refund & Cancellation Policy', 'monetization', 'Refund and cancellation terms for bookings, memberships and purchases.', '/refund-policy', 300, 1),
 ('creator-agreement', 'Creator Agreement', 'artist', 'Terms for creators who publish on Tunevio.', '/creator-agreement', 100, 1),
 ('artist-submission', 'Artist Submission Terms', 'artist', 'Terms for submitting music to Tunevio.', '/artist-submission', 110, 1),
 ('dmca', 'DMCA Policy', 'copyright', 'How to report copyright infringement and file a counter-notice.', '/dmca', 500, 1);
INSERT INTO public.legal_document_versions(document_slug, version, title, body, published_at)
SELECT slug, 1, title, '', now() FROM public.legal_documents;

DO $seed$
DECLARE
  head text := $h$This document is part of the Tunevio Legal Center. It applies to the Tunevio platform, the website at https://tunevio.com and the Tunevio apps (together, the "Services"). "Tunevio", "we", "us" and "our" mean [ADMIN PLACEHOLDER: Tunevio legal entity name and state of organization], the operator of the Services. "You" means the person or organization using the Services. This document supplements the Tunevio Terms of Service. If the two conflict on the subject covered here, this document controls for that subject only.

$h$;
  tail text := $t$

## Intellectual Property
You keep ownership of the music, videos and other content you upload. Tunevio does not claim ownership of uploaded content. You grant Tunevio only the licenses described in the Terms of Service and the applicable creator agreements, which are the licenses needed to host, stream, display and promote that content on the Services. The Tunevio name, logo, software and design belong to Tunevio.

## Disclaimers and Limitation of Liability
The Services are provided "as is" and "as available". To the fullest extent permitted by law, Tunevio disclaims implied warranties and is not liable for indirect, incidental, special, consequential or punitive damages. Nothing in this document limits liability that cannot be limited by law. [ATTORNEY REVIEW: liability cap, carve-outs and state-specific consumer protections]

## Dispute Resolution
Please contact us first so we can try to resolve a concern informally. [ATTORNEY REVIEW: governing law, venue, arbitration and class-action waiver] [ADMIN PLACEHOLDER: governing state]

## Changes to This Document
We may update this document. The current version, its effective date and its version history appear on this page. For material changes we will give notice through the Services and, where required, ask you to accept the updated version before you continue using the affected feature.

## Contact
Questions about this document can be sent to tunevioapp@gmail.com. [ADMIN PLACEHOLDER: registered mailing address]
$t$;
  r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
  ('community-guidelines', 'Community Guidelines', 'general', 'Conduct standards for everyone on Tunevio.', 50,
   'Confirm the list of prohibited content matches the Acceptable Use Policy before publishing.',
$b$## 1. Purpose
Tunevio is a place for artists, hosts, labels and listeners to share and enjoy music. These Guidelines describe the conduct we expect in profiles, comments, direct messages, live chat, live rooms and the Live Arena.

## 2. Respectful Conduct
- Treat other members with respect, including when you disagree or compete.
- Give honest feedback on music without attacking the person who made it.
- Follow the instructions of hosts and moderators in live rooms.

## 3. Prohibited Conduct
- Harassment, bullying, stalking, threats or encouragement of violence or self-harm.
- Hate speech or discrimination based on race, ethnicity, national origin, religion, sex, gender identity, sexual orientation, age or disability.
- Sexual content involving minors, non-consensual intimate content and sexual exploitation of any kind.
- Impersonating another person, artist, label or Tunevio staff.
- Spam, scams, fraud, and attempts to manipulate streams, votes or rankings.
- Sharing another person's private information without permission.
- Uploading or streaming content you do not have the rights to use.

## 4. Reporting
You can report a profile, track, video, message or live room using the report controls in the Services, and you can block another member from messaging you. Reports are reviewed by Tunevio administrators. Reporting in good faith is never a violation. Knowingly filing false reports is.

## 5. Moderation and Consequences
Tunevio has zero tolerance for objectionable content and abusive users. Depending on severity and history, we may remove content, mute or remove a member from a live room, restrict features, suspend an account or terminate it under the Account Suspension & Termination Policy. We may act without prior notice where needed to protect members or the Services.
$b$),
  ('data-retention-policy', 'Data Retention & Account Deletion Policy', 'general', 'How long Tunevio keeps information and how account deletion works.', 60,
   'Seven-year financial retention matches the saved Tunevio rule. Attorney should confirm retention periods for non-financial data and state privacy law deletion timelines.',
$b$## 1. What We Keep and Why
We keep account information for as long as your account is open and as needed to provide the Services. Details of what we collect are in the Privacy Policy.

## 2. Deleting Your Account
You can request deletion of your account from your account settings or by emailing us. An administrator may also delete an account at the account holder's request. When an account is deleted, we remove the account's sign-in, profile and uploaded files from active systems, subject to the exceptions below. Deletion cannot be undone.

## 3. Financial and Transaction Records
Payment records and artist earnings records are retained for seven (7) years after account deletion. Deleting an account does not erase these records and does not erase unpaid artist earnings. Retaining these records does not keep the account accessible and does not authorize us to keep unrelated personal content.

## 4. Other Exceptions
We may retain limited information where needed to:
- comply with law, tax and accounting obligations or a valid legal request;
- investigate or prevent fraud, artificial streaming or abuse;
- resolve disputes, chargebacks and copyright claims;
- enforce a suspension or termination, including to prevent a terminated member from re-registering.

## 5. Backups and Third Parties
Deleted information may remain in backups for a limited period before it is overwritten. [ATTORNEY REVIEW: backup retention period] Information held by third-party providers such as payment processors is governed by their own policies.

## 6. Timing
[ATTORNEY REVIEW: maximum time to complete a deletion request under applicable state privacy laws]
$b$),
  ('account-termination-policy', 'Account Suspension & Termination Policy', 'general', 'When accounts can be suspended or closed, and how to appeal.', 70,
   'Appeal window and the handling of earnings held for fraud need attorney review.',
$b$## 1. Suspension
We may temporarily suspend an account, or specific features such as uploading, going live, voting or payouts, when we reasonably believe that the account has violated our terms or policies, presents a security or fraud risk, or is under investigation. A suspended creator application shows the status "Suspended" with the administrator's message.

## 2. Termination
We may permanently terminate an account for serious or repeated violations, including harassment, infringement, fraud, artificial streaming or attempts to evade a previous suspension. You may close your own account at any time.

## 3. Repeat Violations
Repeated violations lead to stronger action. Accounts that repeatedly infringe copyright are terminated in appropriate circumstances under the DMCA Policy.

## 4. Fraud-Related Restrictions
Where we suspect fraud, artificial streaming or payment abuse, we may hold payouts and exclude the affected activity from royalty calculations while we investigate, as described in the Fraud & Artificial Streaming Policy.

## 5. Appeals and Reinstatement
You may appeal a suspension or termination by emailing tunevioapp@gmail.com from the email address on the account and explaining why you believe the decision was wrong. [ATTORNEY REVIEW: appeal window and response time] Reinstatement is at Tunevio's reasonable discretion and may be conditional.

## 6. Outstanding Payments and Royalty Balances
Legitimately earned and undisputed balances remain payable after termination, subject to the minimum payout amount, verification of your payout account and any lawful hold or offset. Amounts attributable to fraud or violations are not earned. [ATTORNEY REVIEW: forfeiture and offset language]

## 7. Effect of Termination
When an account is terminated, access ends and paid memberships stop renewing. Fees already paid are handled under the Refund & Cancellation Policy. Records are retained as described in the Data Retention & Account Deletion Policy.
$b$),
  ('artist-royalty-agreement', 'Artist Royalty Distribution Agreement', 'artist', 'How music royalties are calculated and paid to artists and labels.', 120,
   'OWNER DECISION REQUIRED before publishing. Three different artist shares exist: the brief asks for 70% Starter / 80% Pro / 90% Label; the saved Tunevio rule is a single 60% artist pool / 40% Tunevio; the royalty calculator in the database currently splits 70% artist pool / 20% platform / 10% incentive pool. The draft uses a placeholder. A 90-day payout schedule is not configured anywhere in the system. Real royalty payouts have not been tested or approved. Entertainment attorney review required.',
$b$## 1. Scope
This Agreement explains how Tunevio calculates and pays music streaming royalties to artists and labels. It does not cover merchandise, Pay What You Want music sales, tips or bookings, which have their own terms.

## 2. Definitions
- **Gross Revenue** means amounts Tunevio actually receives from the eligible revenue sources in Section 3 during a calendar month.
- **Net Music Revenue** means Gross Revenue less refunds, chargebacks, taxes, payment processing fees and applicable music licensing obligations.
- **Artist Royalty Pool** means the portion of Net Music Revenue set aside for artists for that month.
- **Qualified Stream** has the meaning given in the Streaming & Monetization Policy.
- **Artist Share** means an artist's proportional part of the Artist Royalty Pool.

## 3. Eligible Revenue Sources
Revenue recorded by Tunevio for the month from listener memberships, artist memberships and, where applicable, advertising and other sources Tunevio designates as eligible. [ATTORNEY REVIEW: confirm which sources are included]

## 4. Artist Royalty Pool Percentage
The Artist Royalty Pool equals [OWNER DECISION REQUIRED: artist pool percentage, and whether it differs for Starter, Pro and Label accounts] of Net Music Revenue. The percentage is applied to Net Music Revenue, not to the price of any single membership and not to any single stream.

## 5. How Your Share Is Calculated
Each month, Tunevio totals the Qualified Streams of all artists. Your Artist Share is your Qualified Streams divided by all Qualified Streams for that month, multiplied by the Artist Royalty Pool. Tunevio does not pay a fixed amount per stream and does not guarantee any minimum earnings.

## 6. Statements and Reconciliation
Monthly royalty amounts appear in your artist earnings. An amount stays pending until it is finalized. Tunevio may correct a pending amount to reflect refunds, chargebacks, removed streams or calculation errors.

## 7. Payment Eligibility
To be paid you must have a verified payout account with our payment provider, provide required tax documentation, be in good standing, and have an available balance of at least the minimum payout amount, currently $25.00.

## 8. Payment Schedule
[OWNER DECISION REQUIRED: payout schedule. No fixed schedule, including a 90-day schedule, is currently configured.] Payouts begin only after Tunevio has activated royalty payouts.

## 9. Deductions and Fees
Payment processing and transfer fees charged by the payment provider, currency conversion costs and legally required withholdings may be deducted.

## 10. Holds, Fraud and Recovery
Tunevio may hold payment of amounts under investigation for fraud or artificial streaming, exclude invalid streams from calculations, and recover amounts paid on invalid streams where legally permitted.

## 11. Disputed Royalties
If you believe a statement is wrong, notify us in writing within [ATTORNEY REVIEW: dispute window] of the statement date with the details. We will review and respond in good faith.

## 12. Labels
Where a label manages an artist's catalog, payments follow the arrangement recorded between the label and the artist on Tunevio and the Label & Distributor Agreement. Tunevio is not a party to private label contracts.

## 13. Taxes
You are responsible for taxes on your earnings. [ATTORNEY REVIEW: tax form collection and withholding]

## 14. Termination
If your account closes, undisputed earned balances remain payable under the Account Suspension & Termination Policy.
$b$),
  ('label-agreement', 'Label & Distributor Agreement', 'artist', 'Responsibilities of record labels and distributors managing artists on Tunevio.', 130,
   'Label revenue allocation depends on the royalty share decision. Attorney should review authority and indemnity language.',
$b$## 1. Label Accounts
A record label account requires an approved label application. The label's representative confirms that they are authorized to act for the business named in the application and that the business information provided is accurate.

## 2. Team Members
A label may invite team members with defined roles. The label owner is responsible for the actions of its team on the Services and for keeping access current.

## 3. Artist Authorization
A label may manage an artist's catalog on Tunevio only with that artist's authorization. Artists join a label's roster by accepting the label's invitation. The label will not upload, edit or collect on an artist's content without a valid agreement with that artist.

## 4. Ownership and Licensing Representations
The label represents and warrants that it owns or controls the rights needed for every recording, composition, artwork and video it delivers, that it has obtained all required licenses and consents, and that the content does not infringe any third party's rights.

## 5. Distribution Rights
The label grants Tunevio the non-exclusive right to host, stream and promote delivered content on the Services. Tunevio does not acquire ownership. [ATTORNEY REVIEW: scope, territory and term of license, and any off-platform distribution]

## 6. Revenue Allocations
Royalties are calculated under the Artist Royalty Distribution Agreement. Any division of royalties between a label and its artists is governed by their own contract. Tunevio may rely on the roster and contract details recorded on the Services.

## 7. Catalog Management
The label is responsible for accurate metadata, credits, release dates and takedown requests for its catalog.

## 8. Copyright Disputes
If ownership of content is disputed, Tunevio may remove or disable the content and hold related earnings until the dispute is resolved. The label will indemnify Tunevio for claims arising from content it delivered. [ATTORNEY REVIEW: indemnity]

## 9. Termination
Either party may end the label account. Termination does not affect rights of artists in their own accounts or earnings already accrued.
$b$),
  ('artist-verification-policy', 'Artist Verification & Account Approval Policy', 'artist', 'Which accounts need approval, what is required and how decisions are made.', 140,
   'Reflects the current signup rules. Minimum age is not yet defined. Attorney should review the handling of identity documents.',
$b$## 1. Account Types
Tunevio offers Listener, Music Artist, DJ, Live Host and Record Label accounts.
- Listener and Music Artist accounts do not require administrator approval.
- DJ, Live Host and Record Label accounts require administrator approval before their tools unlock.

## 2. Information We Require
Every account provides a legal first and last name and date of birth. Artists, DJs and hosts also provide a biography and location and accept the agreements for their role. Labels provide the business name, phone, address, website and representative. A profile photo, or a logo for labels, is required. [ADMIN PLACEHOLDER: minimum age requirement]

## 3. Identity and Ownership Verification
We may ask for documents to confirm identity, authority to represent a business, or ownership of music. Verification documents are private. They are visible only to the applicant and to Tunevio administrators.

## 4. Application Statuses
An application shows one of these statuses: Incomplete Registration, Email Verification Pending, Submitted for Review, Pending Administrator Approval, Approved, Rejected or Suspended, together with any message from the administrator.

## 5. Decisions
Administrators may approve, reject, request more information or suspend. A written message is given when an application is rejected, when information is requested and when an account is suspended. Decisions are recorded.

## 6. Impersonation
You may not register as, or claim to represent, another person, artist or label. Accounts that impersonate others are removed.

## 7. Rights Verification
Verification of music rights is performed by administrators only. Artists cannot mark their own rights as verified.

## 8. Appeals and Removal of Approval
You may respond to a rejection or information request by updating your application. Approval may be removed if information proves false or the account violates our policies.
$b$),
  ('music-video-agreement', 'Music Video Content Agreement', 'artist', 'Rights and permissions required to upload music videos.', 150,
   'Sync and performer release language requires entertainment attorney review.',
$b$## 1. Scope
This Agreement applies to every music video you upload to Tunevio.

## 2. What You May Upload
Only the kinds of video Tunevio allows for music videos, linked to the song they belong to. You must confirm your rights at upload. Every video is reviewed by an administrator before it is shown publicly. Upload limits apply to each account.

## 3. Your Rights and Permissions
By uploading a video you represent and warrant that you own or have written permission for:
- the video itself, including all footage;
- the master sound recording used in it;
- the musical composition, including the synchronization right to pair it with video;
- the name, image and performance of every featured performer;
- the contributions of the director, producer, editor and crew;
- any third-party footage, artwork, logos, locations and samples.

## 4. License to Tunevio
You grant Tunevio a non-exclusive license to host, stream, display and promote the video on the Services. You keep ownership. [ATTORNEY REVIEW: license scope and term]

## 5. Review and Removal
Tunevio may decline, unpublish or remove a video that does not meet these terms, receives a valid copyright complaint or violates our policies. You may remove your own video at any time. Removal stops new playback and does not affect records Tunevio must keep.

## 6. No Royalty From Video Playback
Video playback is separate from music streaming and does not by itself generate music streaming royalties.

## 7. Claims
You are responsible for claims arising from videos you upload. [ATTORNEY REVIEW: indemnity]
$b$),
  ('licensing-policy', 'Music & Video Licensing Policy', 'copyright', 'The rights artists must hold for music and video on Tunevio.', 510,
   'CRITICAL: have an entertainment attorney review Tunevio''s own licensing position (performance, mechanical) before public streaming launches. Tunevio currently relies on artist warranties.',
$b$## 1. Overview
Music involves several separate rights. This Policy explains the rights that must be cleared for content on Tunevio and who is responsible for them.

## 2. Rights Involved
- **Sound recording (master) rights:** the rights in a specific recording.
- **Musical composition rights:** the rights in the underlying song, its music and lyrics.
- **Mechanical rights:** the right to reproduce and distribute a composition in a recording.
- **Public performance rights:** the right to perform or stream a composition publicly.
- **Synchronization rights:** the right to pair a composition with video.

## 3. Artist Responsibility
Tunevio is a platform for original and properly licensed content. When you upload, you represent and warrant that you own or control every right needed for Tunevio to stream your content, or that you have obtained the licenses needed. This includes cover songs, remixes, beats bought or leased from producers, and collaborations.

## 4. Samples and Third-Party Material
You must clear every sample, interpolation and third-party element before uploading. A lease or license must allow commercial streaming.

## 5. Splits and Collaborators
You are responsible for agreements with co-writers, producers, featured artists and anyone else entitled to share in your earnings. Rights and splits recorded on Tunevio are records you provide. Tunevio does not verify them unless an administrator has marked them verified.

## 6. Tunevio's Licensing
[ATTORNEY REVIEW: Tunevio's obligations to performing rights organizations, mechanical licensing collectives and other licensors, and how those costs are treated in royalty calculations]

## 7. Infringement
Copyright complaints are handled under the DMCA Policy. Tunevio may remove content, hold related earnings and terminate repeat infringers.
$b$),
  ('streaming-monetization-policy', 'Streaming & Monetization Policy', 'monetization', 'What counts as a qualified stream and how streams earn.', 310,
   'Drafted from the current stream-counting behavior. OWNER CONFIRM: whether plays by signed-out visitors and an artist''s plays of their own song in the regular player are excluded. Do not publish until confirmed.',
$b$## 1. Play Counts and Qualified Streams
Tunevio records two things. A **play** is counted when a song starts in the Tunevio player and appears in public play counts. A **Qualified Stream** is a play that meets the requirements below and can count toward royalties. A play is not automatically a Qualified Stream.

## 2. Minimum Listening Requirement
A stream qualifies only after at least 30 seconds of actual listening. Time skipped by seeking and time spent paused does not count. Listening time is measured by the player and limited by the time that has actually passed on Tunevio's servers.

## 3. Eligible Listeners
[OWNER DECISION REQUIRED: whether streams from free listener accounts and from signed-out visitors qualify, and whether an artist's plays of their own songs are excluded in the regular player]

## 4. Live Arena and Live Room Streams
When a host plays a song in a live room, each signed-in listener who hears at least 30 seconds of it with sound on earns the artist one Qualified Stream. In addition:
- muted, paused or zero-volume time does not count;
- the room host and the song's own artist do not generate a stream from that room play;
- each listener can generate one stream per room play, and extra tabs or reconnections do not add more;
- a listener cannot generate streams from two rooms at the same time;
- visitors without an account can listen but do not generate a stream.

The stream is credited to the artist's original song.

## 5. Verification
Tunevio validates streams and may exclude streams that are duplicated, automated, artificially generated or otherwise invalid under the Fraud & Artificial Streaming Policy.

## 6. Revenue Attribution
Qualified Streams determine each artist's share of the monthly Artist Royalty Pool under the Artist Royalty Distribution Agreement. Tunevio does not pay a fixed amount per stream.

## 7. Monetization Eligibility
To receive payouts an artist must be in good standing, have rights to the music, and have a verified payout account.

## 8. Other Earnings
Pay What You Want music sales, merchandise and tips are separate from streaming royalties and follow their own terms.
$b$),
  ('fraud-streaming-policy', 'Fraud & Artificial Streaming Policy', 'monetization', 'Rules against fake streams, fake accounts and vote manipulation.', 320,
   'Recovery (clawback) of paid royalties needs attorney review for enforceability.',
$b$## 1. Purpose
Royalties are shared among artists, so fake activity takes money from real artists. Tunevio prohibits any attempt to inflate streams, votes, followers or rankings.

## 2. Prohibited Activity
- Streams generated by bots, scripts, emulators or any automated playback.
- Playing music on loop or muted for the purpose of generating streams.
- Creating or using fake or multiple accounts to stream, vote or follow.
- Buying, selling or trading streams, votes, followers or playlist placement.
- Coordinated schemes to stream or vote in exchange for payment or reward.
- Manipulating battle or contest voting, including repeat or automated votes.
- Using stolen payment methods or abusing free trials, refunds or chargebacks.

## 3. Detection and Investigation
Tunevio monitors activity for unusual patterns and may review any account. We do not disclose detection methods. During a review we may ask you for information.

## 4. Consequences
Where we reasonably determine that activity is artificial or fraudulent, we may:
- remove the affected streams, votes and counts;
- exclude the activity from royalty calculations;
- hold payouts while we investigate;
- withhold amounts attributable to invalid activity and, where legally permitted, recover amounts already paid; [ATTORNEY REVIEW: recovery and offset]
- disqualify an artist from a battle or contest;
- restrict, suspend or terminate the account.

## 5. Artist Responsibility
You are responsible for promotion done on your behalf. Using a third-party service that generates artificial streams violates this Policy even if you did not know its methods.

## 6. Reporting and Appeals
Report suspected manipulation to tunevioapp@gmail.com. Appeals follow the Account Suspension & Termination Policy.
$b$),
  ('subscription-policy', 'Subscription & Automatic Renewal Policy', 'monetization', 'Membership prices, free trials, renewals and cancellation.', 330,
   'Prices and trial lengths match the live plans. Attorney should review auto-renewal disclosures against state laws (for example California) and Apple requirements.',
$b$## 1. Plans and Prices
Tunevio offers these monthly plans in U.S. dollars:
- Listener Premium: $6.99 per month
- Fan Premium: $14.99 per month
- Student: $4.99 per month
- Artist Starter: free
- Artist Pro: $9.99 per month
- Label Plan: $49.99 per month

Taxes may be added where required. Benefits of each plan are described on the pricing page at the time of purchase.

## 2. Free Trials
New members may be offered a free trial: 7 days on listener plans and 30 days on Artist Pro and the Label Plan. A payment method is required to start a trial. Each member is eligible for one free trial. Unless you cancel before the trial ends, your membership begins and your payment method is charged the plan price.

## 3. Automatic Renewal
Paid memberships renew automatically every month at the then-current price until you cancel. Your billing date is the day your paid membership or trial began.

## 4. Cancelling
You can cancel at any time from your billing settings. Cancellation stops future renewals. You keep access until the end of the period you already paid for. Fees already charged are not refunded except as stated in the Refund & Cancellation Policy or required by law.

## 5. Upgrades and Downgrades
You can change plans from your billing settings. [ATTORNEY REVIEW: proration and timing of plan changes]

## 6. Failed Payments
If a renewal payment fails, we or our payment provider may retry it. If payment is not completed, paid benefits end.

## 7. Purchases Through the App Store
Memberships bought in the Tunevio iPhone app are billed by Apple through your Apple Account, renew automatically unless cancelled at least 24 hours before the end of the period, and are managed and cancelled in your Apple Account settings. Refunds for those purchases are handled by Apple. If memberships are offered through Google Play, Google's billing terms will apply in the same way.

## 8. Price Changes
We will give notice before a price change takes effect for your membership.
$b$),
  ('advertising-policy', 'Advertising & Sponsored Content Policy', 'monetization', 'Rules for ads, sponsored artists and paid promotion.', 340,
   'Advertising products are not all live. Confirm which placements exist before publishing. FTC endorsement disclosure language needs attorney review.',
$b$## 1. Scope
This Policy applies to advertising, sponsored artists, featured placements and other paid promotion on Tunevio, where those products are offered.

## 2. Disclosure
Paid placements are identified as sponsored, featured or promoted. Creators who are paid or given something of value to promote a product, service or artist must clearly disclose that relationship. [ATTORNEY REVIEW: FTC endorsement guidance]

## 3. Organic Rankings Are Separate
Charts, certifications, battle results and play counts are based on real activity. Payment does not change them. Paid placements appear only in positions designated for promotion.

## 4. Prohibited Advertising
- Illegal products or services.
- False, misleading or deceptive claims.
- Hate, harassment, or sexually explicit content.
- Services that sell streams, votes or followers.
- Content that infringes another party's rights.
- Advertising directed to minors for age-restricted products.

## 5. Advertiser Responsibilities
Advertisers are responsible for their content, for holding the rights to everything in it, and for complying with applicable law. Tunevio may reject or remove any advertisement.

## 6. Payment
Fees for promotional placements are shown before purchase. Once a placement has been delivered or activated it is not refundable, as stated in the Refund & Cancellation Policy.

## 7. No Guarantee of Results
Tunevio does not guarantee streams, followers, sales or any other result from paid promotion.
$b$),
  ('payment-disclosure', 'Payment Processing Disclosure', 'monetization', 'How payments and payouts are processed on Tunevio.', 350,
   'Confirm exact fee language with Stripe terms. Attorney review of chargeback fee language.',
$b$## 1. Payment Providers
Payments on the Tunevio website are processed by Stripe. Purchases in the Tunevio iPhone app are processed by Apple. Tunevio does not store full card numbers.

## 2. Checkout
Memberships, bookings, store orders and music purchases are completed through secure checkout. A purchase is confirmed only after the payment provider reports that payment succeeded.

## 3. Payouts to Artists and Hosts
Payouts are made through Stripe Connect. To receive payouts you must create a connected payout account with Stripe, complete Stripe's identity and bank account verification, and accept Stripe's Connected Account Agreement. Tunevio cannot pay out to an account that Stripe has not enabled.

## 4. Minimum and Timing
The minimum payout is $25.00. After a transfer is sent, funds typically reach your bank in 1 to 2 business days, depending on your bank and Stripe.

## 5. Fees
Payment processors charge processing fees on transactions. Where earnings are calculated on a net basis, processing fees attributable to the transaction are deducted before your share is calculated. Your bank or Stripe may charge additional fees.

## 6. Holds
Payouts may be delayed or held where required by the payment provider, where verification is incomplete, or where a transaction is under review for fraud, a refund or a dispute.

## 7. Refunds and Chargebacks
Refunds are returned to the original payment method. If a payment is refunded or charged back, related earnings are reversed. Please contact us before filing a chargeback. [ATTORNEY REVIEW: chargeback fees]

## 8. Third-Party Responsibility
Payment providers are independent companies. Their services are governed by their own terms and privacy policies, and Tunevio is not responsible for their acts, outages or decisions.
$b$),
  ('live-streaming-policy', 'Live Streaming & Broadcasting Policy', 'arena', 'Standards for hosts, moderators, speakers and listeners in live rooms.', 400,
   'Recording and replay consent language needs attorney review (state recording-consent laws).',
$b$## 1. Scope
This Policy applies to live audio rooms, live video, stages and broadcasts on Tunevio.

## 2. Host Responsibilities
The host owns the live room and is responsible for what happens in it. Hosts must follow our policies, play only music they have the right to play, and act on abuse in their room.

## 3. Moderators
A host may appoint moderators to help manage chat and participants. Moderators act under the host's authority and must apply these rules fairly.

## 4. Speakers and Stage Participants
Only the host and people the host brings on stage may speak or appear on camera. Participants on stage can mute their own microphone. The host can remove a participant from the stage at any time.

## 5. Listeners
Listeners may listen, chat and react. Listeners must follow the Community Guidelines and the directions of the host and moderators.

## 6. Broadcasting Standards
Live content must not include illegal activity, sexual content involving minors, non-consensual intimate content, credible threats, hate speech or harassment. Mature language and themes may occur in live music content.

## 7. Copyright
Do not broadcast music, video or other material you do not have the right to use. Live rooms are subject to the DMCA Policy.

## 8. Recording and Replay
Live sessions may be recorded and made available for replay. By going on stage or on camera you consent to being recorded and to the recording being shown on the Services. [ATTORNEY REVIEW: recording consent]

## 9. External Destinations
If a host sends a broadcast to another platform, that platform's rules also apply.

## 10. Removal
Hosts, moderators and Tunevio administrators may mute, time out or remove any participant. Tunevio may end a live room that violates our policies.
$b$),
  ('live-arena-agreement', 'Live Arena Participation Agreement', 'arena', 'Terms for artists, hosts and guests taking part in the Live Arena.', 410,
   'Performer release and replay consent need attorney review.',
$b$## 1. Participation
The Live Arena hosts song battles, freestyle battles and showcases. By entering you agree to this Agreement, the Contest, Battle & Voting Rules and the Community Guidelines.

## 2. Artist Battles
An artist may have one pending or active 1v1 opponent at a time. A battle is confirmed when the challenged artist accepts. Songs entered in the Arena come from the artist's own profile, and the artist must hold the rights to them.

## 3. Host and Moderator Authority
The host schedules and starts confirmed battles, controls the stage and applies the rules. Decisions of the host and Tunevio administrators on conduct and procedure are final, subject to the dispute process in the Rules.

## 4. Guests
Guests brought on stage must follow this Agreement and the Live Streaming & Broadcasting Policy.

## 5. Performance Permissions
You grant Tunevio the right to stream your live performance and your entered songs in the Arena. You confirm that you have the right to perform and that your performance does not infringe anyone's rights.

## 6. Voting
Audience voting is run by Tunevio as described in the Contest, Battle & Voting Rules.

## 7. Recording and Replay
Arena sessions may be recorded and shown as replays. By participating you consent to this use of your name, image, voice and performance on the Services. [ATTORNEY REVIEW: scope of release]

## 8. Conduct and Disqualification
Participants may be removed or disqualified for abusive conduct, vote manipulation, entering content they do not have rights to, or failing to appear.

## 9. No Guarantee
Participation does not guarantee exposure, streams, earnings or any prize.
$b$),
  ('battle-rules', 'Contest, Battle & Voting Rules', 'arena', 'Eligibility, voting, tournaments and disputes for battles.', 420,
   'Tie-breaking procedure and prizes are not defined in the system. If prizes of value are ever offered, sweepstakes and contest law review is required before publishing.',
$b$## 1. Battle Eligibility
Battles are open to artist accounts in good standing. An artist may have only one pending or active 1v1 opponent at a time.

## 2. Tournament Format
A tournament has 20 slots. An accepted matchup holds one slot until the battle is completed or cancelled. When all 20 slots are filled, new entries close until a slot opens. The winner of a battle may enter again when a slot is available. The loser is out for the rest of that tournament and becomes eligible again when a host starts the next tournament.

## 3. Voting Eligibility
Voting requires a signed-in Tunevio account. Each account may cast one vote per battle. Votes cannot be changed after they are submitted.

## 4. Voting Window
In a song battle, voting opens only after both songs have finished playing. In a freestyle battle, voting closes at the deadline shown, and the result is determined when the deadline passes.

## 5. Vote Integrity
Automated votes, votes from fake or multiple accounts, and paid or traded votes are prohibited. Tunevio records voting attempts and may remove invalid votes under the Fraud & Artificial Streaming Policy.

## 6. Ties
[ADMIN PLACEHOLDER: tie-breaking procedure]

## 7. Prizes and Awards
Unless Tunevio announces otherwise in writing for a specific event, battles carry no cash prize or prize of value. [ATTORNEY REVIEW: contest and sweepstakes law if prizes are offered]

## 8. Disqualification
An artist may be disqualified for vote manipulation, abusive conduct, entering content without the rights to it, or failing to appear. A disqualification may change the recorded result.

## 9. Disputes
Raise a dispute about a result by emailing tunevioapp@gmail.com within [ADMIN PLACEHOLDER: number of days] days of the battle. Tunevio's decision after review is final.
$b$),
  ('third-party-services', 'Third-Party Services Policy', 'copyright', 'The outside services Tunevio relies on and their limits.', 520,
   'Confirm the provider list is complete before publishing. Keep it in step with the Privacy Policy.',
$b$## 1. Overview
Tunevio relies on independent companies to deliver parts of the Services. This Policy describes the kinds of providers we use. How personal information is shared with them is described in the Privacy Policy.

## 2. Payment Processors
Stripe processes website payments and creator payouts. Apple processes purchases made in the iPhone app, and a subscription management provider helps us confirm those purchases.

## 3. Cloud Hosting and Storage
The Services, their database and uploaded media are hosted with cloud infrastructure and storage providers, including Cloudflare for media storage.

## 4. Audio and Video Delivery
Live audio and video rooms are delivered through a real-time media provider. Recorded music and video are delivered from our storage providers.

## 5. Authentication
You can sign in with an email address and password or with Sign in with Apple. When you use a third-party sign-in, that provider confirms your identity to us under its own terms.

## 6. Analytics and Email
We use providers to measure how the Services are used and to send account and notification emails.

## 7. External Integrations
Creators may link to or broadcast to other platforms and may link external profiles. Links are provided by members and are not verified by Tunevio. Your use of another platform is governed by that platform's terms.

## 8. Limitations
Third-party services are outside Tunevio's control. They may change, fail or become unavailable, which can affect the Services. To the extent permitted by law, Tunevio is not responsible for the acts, omissions, outages or policies of third-party providers.
$b$)
  ) AS t(slug, title, category, summary, sort_order, notes, body)
  LOOP
    INSERT INTO public.legal_documents(slug, title, category, summary, sort_order, review_notes)
    VALUES (r.slug, r.title, r.category, r.summary, r.sort_order, r.notes);
    INSERT INTO public.legal_document_versions(document_slug, version, title, body, change_note)
    VALUES (r.slug, 1, r.title, head || r.body || tail, 'Initial draft');
  END LOOP;
END $seed$;