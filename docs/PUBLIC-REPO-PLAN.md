# Standalone Thai rights reader

Publish the Thai rights reader at `Nonarkara/law.nonarkara.org` from its own Git history. A contributor should be able to clone it, run the reader and exercise its complete editorial lifecycle. A visitor should be able to reach a verified official source in Thai while lessons await review. Repository publication and approval of a particular edition are separate decisions.

## 1. Assemble the source

Start in an empty directory with a new Git root. Select files individually. Keep the rights reader handler, its browser JavaScript and CSS, and all ten rights modules covering the model, catalogue, validation, build, review, source checks, queue, preview, smoke and geometry. Provide a dedicated Express entry point that mounts the public reader. Declare the actual supported Node version and generate a lockfile for these dependencies. Provide usable commands in the README for installation, tests, local preview, public serving and source checks.

Trace imports and file reads as well as copied files. The model imports a library and reads a pilot edition. Supply public-safe equivalents with the expected interfaces. Retain the right to render a situation, reveal a clue, change a choice, reach help and use a text-only route. Exercise those paths with clearly fictional, nonlegal fixtures in tests. Keep synthetic reviewers and records confined to tests. Include the font and its license together only after checking its provenance. Grant software and artwork licenses only with the owner's authority.

Review the entire staged tree, including test descriptions, generated files, package metadata, comments, URLs, symlinks and binary metadata. Keep private editorial records, identifying details, personal images, reference plates, draft artwork, original case material, operational state, credentials, unrelated app code and historical commits outside the public repository. Check file contents even when a filename looks harmless.

## 2. Give the reader a useful first action

For an edition with zero approved lessons, publish a Thai entry page with a small set of directly verified official source links. Name each institution and tell readers what they can find there. Check the destination and final hostname and record the date. Keep any statement about entitlement, remedies, time limits, contact availability or case-specific advice inside the editorial process. Provide a readily visible exit and keyboard-accessible navigation. The first useful action must work without accounts, a model, personal submissions or JavaScript.

On the first approved lesson, enable discovery from the same entry point. Preserve text-only access and access to help without completing the exercise. An illustrated edition additionally needs asset-specific permission and approval. Give credit where required and record the precise reviewed asset digest.

## 3. Preserve the release mechanism

Use separate preview and public output directories and a dedicated public runtime. Keep preview loopback-only. The public runtime serves the active manifest and rechecks dependencies at request time. Serve only approved routes, including their related images and printable or text versions. Keep runtime data outside the document root. Publish versioned releases by switching the active manifest atomically. Source changes, withdrawals and expirations must take effect on already built releases, including a release selected for rollback.

Before activation, validate the exact content digests, source versions, effective and review dates, referral state and asset digests. A reachable source URL proves connectivity only. A designated Thai legal reviewer records substantive decisions through the review process. Keep contact information and underlying evidence in controlled storage. A public release may expose a review date and a stable public reference appropriate for the reader.

## 4. Verify from a fresh clone

1. From a new clone with no sibling projects, local credentials or prebuilt state, follow the README literally. Install with the lockfile, run the tests, build the default public edition and start its public server. Document any external requirement for browser geometry checks.
2. Run both negative and positive tests with disposable fixtures. Prove a draft and an edited approval fail publication, a correctly approved synthetic edition works in isolation, and holds, expiry and withdrawals affect direct URLs and linked derivatives. Exercise rollback under a continuing hold. Keep fixture output out of deployable releases.
3. Request the homepage, a real official link, a direct unavailable lesson URL and a nonmanifest file. Verify status, response bodies, headers and the public route set. Check the first useful action at phone, tablet and desktop sizes, enlarged text and keyboard-only. A second reviewer checks actual rendered pixels.
4. Inspect the complete staged revision and every ref intended for publication. Push only the reviewed history. Verify the repository is public and repeat the documented workflow from an anonymous remote clone. Record the public commit and precise checks performed.
5. Before changing the domain, verify the intended host configuration and current response. Activate the tested public release only on the intended host. Request the HTTPS homepage and representative routes anonymously, verify the serving revision or content digest, and rehearse restoring the previous permitted edition. Record repository, deployment and editorial status independently.
