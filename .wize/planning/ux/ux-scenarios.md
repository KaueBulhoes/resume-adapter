---
status: ready-for-design
owner: Mantis
created: 2026-09-11
covers_prd_stories: [E01, E02, E03, E04, E05, E06]
---

# UX Scenarios - resume-adapter

## Scenario 1: Save the base resume before the first application

- **Trigger-map row:** 1
- **PRD stories:** E01
- **AC IDs touched:** AC-E01-1, AC-E01-3, AC-E01-4

**Q1 - Who:** A job seeker setting up a personal resume-adaptation tool on a desktop browser.

**Q2 - State:** They are tired of editing separate copies of the same resume and want one dependable source of truth before applying to another role.

**Q3 - JTBD:** Upload a readable PDF or DOCX, confirm it is the active base resume, and know whether the system can use it.

**Q4 - Today:** They keep a file in a local folder or cloud drive, duplicate it for each role, and manually remember which copy is current.

**Q5 - Moment of truth:** They see the uploaded document identified as active and feel they can start a new application without searching for the right file.

**Q6 - Failure mode:** The file is rejected without a useful explanation, the system silently changes the document, or the user cannot tell which resume is active.

**Q7 - Success in their words:** "This is my master resume. I can use it again without losing anything."

**Q8 - Next thing:** Create the first application record.

## Scenario 2: Capture a promising job opportunity

- **Trigger-map row:** 2
- **PRD stories:** E02
- **AC IDs touched:** AC-E02-1, AC-E02-2, AC-E02-3

**Q1 - Who:** The same job seeker who has just found a role worth pursuing.

**Q2 - State:** They are motivated but want to preserve the job context and recruiter details before switching between the job board, email, and the application tool.

**Q3 - JTBD:** Record the role, company, short description, date, and optional recruiter contact so the opportunity is easy to revisit.

**Q4 - Today:** They copy details into scattered notes, bookmarks, or spreadsheets that are disconnected from the resume version they eventually send.

**Q5 - Moment of truth:** They reopen the application record and immediately understand what role it is, when they planned or made contact, and who to contact.

**Q6 - Failure mode:** The form demands unavailable recruiter details, loses the date, or creates a record that cannot be found later.

**Q7 - Success in their words:** "I know exactly which role this is and what I need to do next."

**Q8 - Next thing:** Paste the full job description and request an adaptation.

## Scenario 3: Generate a tailored application package

- **Trigger-map row:** 3
- **PRD stories:** E03
- **AC IDs touched:** AC-E03-1, AC-E03-2, AC-E03-3, AC-E03-4

**Q1 - Who:** A job seeker with an active base resume and a target role open in another tab.

**Q2 - State:** They want speed, but are wary of an AI inventing experience or producing generic language.

**Q3 - JTBD:** Compare the job description with the base resume and receive targeted resume changes plus LinkedIn and email drafts.

**Q4 - Today:** They scan the job description, search their old resumes for matching phrases, and rewrite bullets and outreach messages by hand.

**Q5 - Moment of truth:** The proposed changes point to real experience and make the role-specific relevance obvious without requiring a full rewrite.

**Q6 - Failure mode:** The system invents a qualification, hides unsupported requirements, produces generic outreach, or fails without explaining what happened.

**Q7 - Success in their words:** "It found the strongest parts of my experience and made the connection clear."

**Q8 - Next thing:** Resolve any flagged requirements and review the proposed outputs.

## Scenario 4: Resolve uncertainty and make the content sound human

- **Trigger-map row:** 4 and 5
- **PRD stories:** E04
- **AC IDs touched:** AC-E04-1, AC-E04-2, AC-E04-3, AC-E04-4

**Q1 - Who:** The job seeker reading the generated changes before sending anything to a recruiter.

**Q2 - State:** They are interested in the role but cautious about overstating their experience or sounding unlike themselves.

**Q3 - JTBD:** Understand each flagged gap, choose how to represent it, edit the resume and messages, and approve only accurate content.

**Q4 - Today:** They mentally audit every sentence, switch between documents, and manually remove claims that feel too strong or generic.

**Q5 - Moment of truth:** They can explain why each important change exists and recognize the final text as accurate and personally usable.

**Q6 - Failure mode:** The interface hides the source of a suggestion, allows export before review, or makes it hard to edit one specific message.

**Q7 - Success in their words:** "I know what changed, why it changed, and I am comfortable sending it."

**Q8 - Next thing:** Export the resume and copy the chosen message.

## Scenario 5: Prepare the final materials and apply externally

- **Trigger-map row:** 6
- **PRD stories:** E05
- **AC IDs touched:** AC-E05-1, AC-E05-2, AC-E05-3, AC-E05-4, AC-E05-5

**Q1 - Who:** The job seeker who has approved the adapted resume and messages.

**Q2 - State:** They are ready to apply and want the final step to be predictable rather than another formatting task.

**Q3 - JTBD:** Export the adapted resume in the source format and copy the appropriate LinkedIn or email message for manual sending.

**Q4 - Today:** They copy text between applications, repair broken formatting, and inspect the final PDF repeatedly before sending.

**Q5 - Moment of truth:** The exported file looks like the original resume with the approved content, and the selected message is ready to paste.

**Q6 - Failure mode:** The layout breaks, the wrong version is exported, the system reports success despite an error, or the user cannot tell which message is for which channel.

**Q7 - Success in their words:** "The files are ready; I only need to submit the application myself."

**Q8 - Next thing:** Record the application as sent and optionally revisit the history later.

## Scenario 6: Review history and remove personal data

- **Trigger-map row:** 7 and 8
- **PRD stories:** E01, E02, E05, E06
- **AC IDs touched:** AC-E01-4, AC-E02-3, AC-E06-1, AC-E06-2, AC-E06-3, AC-E06-4

**Q1 - Who:** The job seeker managing their stored resume and application records.

**Q2 - State:** They want to remember what they sent, or they are checking what personal data remains in the system.

**Q3 - JTBD:** Find an old application or delete selected records and files, with clear confirmation that deletion completed.

**Q4 - Today:** They search folders, email threads, and spreadsheets, then manually delete files from multiple locations.

**Q5 - Moment of truth:** The history shows the expected records, and a deletion leaves a clear empty or reduced state without ambiguity.

**Q6 - Failure mode:** Records are hard to find, deletion is irreversible without confirmation, associated files remain, or the interface claims success after a failed operation.

**Q7 - Success in their words:** "I can see what I kept and remove it when I decide to."

**Q8 - Next thing:** Start another application or leave the system with confidence that the stored data is under control.

## Coverage check

| PRD story | Scenarios |
| --------- | --------- |
| E01       | S1, S6    |
| E02       | S2, S6    |
| E03       | S3        |
| E04       | S4        |
| E05       | S5, S6    |
| E06       | S6        |
