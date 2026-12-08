# Job Hunt Agent: User Guide

Job Hunt Agent finds job listings, scores how well each one fits you, and writes a tailored CV and cover letter for the best matches. **You always submit applications yourself.** The site never applies on your behalf.

Your account is private. Nobody else using the site can see your jobs, resume, or emails.

---

## 1. Create your account

1. Open the link you were given and click **Create an account** on the sign-in page.
2. Enter your name, email and a password of at least 8 characters.
3. You're signed in, and you stay signed in on that device for 30 days.

Forgot your password? Ask the site owner. To change it, go to **Profile → Password**. Changing it signs you out on your other devices.

---

## 2. Fill in your Profile (required)

The agent won't run until your Profile has your skills and the job titles you want. Until then, the dashboard shows a banner saying what's missing.

Open **Profile** from the top menu. For lists, put one item per line or separate them with commas.

| Section | What to enter |
|---|---|
| **What you're looking for** | *Job titles you want* (full credit, e.g. `backend engineer`). *Titles that are also fine* (partial credit). *Never show titles containing* (e.g. `senior`, `manager`, `intern`). *Extra search keywords*. |
| **Skills** | *Skills you have*: what's on your resume, e.g. `node.js, react, mongodb`. *Skills you know a little*: partial credit. |
| **Experience and location** | Your years of experience, the experience range you're targeting, preferred and acceptable cities, where you live, the country you can work in, and whether you're open to remote work or relocation. |
| **Contact details** | Name, headline, email, phone, LinkedIn, GitHub and portfolio. These go at the top of every CV and cover letter the agent writes. |

Click **Save profile** at the bottom.

> Scores depend on the Profile. If a job is scored too low or too high, adjust your titles and skills first.

---

## 3. Add your resume

Go to **Resume** and paste the text of your full resume, then click **Save**. You can also upload a `.txt` or `.md` file. For a PDF or Word file, open it, select all, copy, and paste.

The agent writes each tailored CV **only** from this text, and it never makes up experience you don't have. The more complete this is, the better your applications will be.

---

## 4. Choose where jobs come from

At the top of **Profile**, under **Where your jobs come from**, pick one:

| Option | What it does | Needs Gmail? |
|---|---|---|
| **Job boards** | Searches company career pages, Adzuna and other public job boards for the titles in your Profile. | No |
| **Job boards + LinkedIn alerts** *(recommended)* | Everything above, plus the jobs from LinkedIn alert emails in your Gmail. | Yes |
| **LinkedIn alerts only** | Only the jobs from your LinkedIn alert emails. | Yes |

The two LinkedIn options stay greyed out until you connect Gmail (section 5).

---

## 5. Connect Gmail

Connecting Gmail lets the site:

- import jobs from your **LinkedIn job alert** emails, and
- power the **Inbox** page, which spots interview invites and rejections for jobs you applied to.

Access is **read-only**. The site never sends, deletes or changes your email. It stores your login encrypted and never shows it again after you save it.

### Step 1: Turn on 2-Step Verification

Google only offers app passwords when 2-Step Verification is on.

1. Go to <https://myaccount.google.com/security>.
2. Under **How you sign in to Google**, click **2-Step Verification** and follow the steps.

### Step 2: Create an app password

An app password is a separate 16-character password that only this site uses. **Don't enter your normal Google password.**

1. Go to <https://myaccount.google.com/apppasswords>. Sign in again if Google asks.
2. Under **App name**, type something like `Job Hunt Agent`, then click **Create**.
3. Google shows a 16-character password such as `abcd efgh ijkl mnop`. Copy it now, because Google won't show it again.

> **"The setting you're looking for is not available"?** This happens when 2-Step Verification isn't on yet, or when your account is a work or school account whose admin blocks app passwords. In that case, use a personal Gmail account.

### Step 3: Save it on the site

1. On the site, open **Profile → Connections → Gmail**.
2. Enter your **Gmail address** and paste the **app password**. The spaces don't matter.
3. Click **Save**. The site checks the login with Gmail first:
   - If it works, the status changes to **connected · you@gmail.com**.
   - If Gmail rejects it, you'll see an error. Check the address, or create a new app password and try again.

To disconnect, click **Disconnect** on the same card. You can also cut off access at any time by deleting the app password at <https://myaccount.google.com/apppasswords>.

---

## 6. Set up LinkedIn job alerts

LinkedIn emails you new jobs that match a search you save. The site reads those emails and turns them into scored jobs.

### Create an alert

1. Go to <https://www.linkedin.com/jobs/> and search for a role, e.g. `Backend Developer` in `Bengaluru`.
2. Add any filters you want, such as **Date posted**, **Experience level** or **Remote**.
3. Turn on the **Set alert** switch at the top of the results (also labelled **Job alert** or shown as a bell).
4. Repeat for each role or city you care about. Several alerts are fine.

### Make sure the alerts reach the Gmail you connected

1. On LinkedIn, open **Me → Settings & Privacy → Communications → Email** (or go to <https://www.linkedin.com/mypreferences/d/categories/email>).
2. Under **Job seeking → Job alerts**, make sure emails are **on**.
3. Under **Me → Settings & Privacy → Account preferences → Email addresses**, check that your **primary email** is the Gmail you connected to the site. If it isn't, add that Gmail and make it primary.
4. To manage existing alerts, go to <https://www.linkedin.com/jobs/jam/>.

### Good to know

- The site reads alert emails from **`jobalerts-noreply@linkedin.com`** that are **up to 30 days old**, and at most the 100 most recent.
- Archived alerts still count, because the site searches *All Mail*. **Deleted** alerts don't count.
- Don't set up a Gmail filter that deletes these emails. A filter that skips the inbox or adds a label is fine.
- Alerts can take a day to start arriving. If you've just created them, wait for the first email before running the agent.
- The same job appearing in several alert emails is only added once.

---

## 7. Run the agent

1. Go to the **Dashboard** and click **Run agent**.
   - Tick **Dry run** to preview what it would find. A dry run doesn't save anything and doesn't use any AI.
2. The run takes a few minutes. You can leave the page while it runs.
3. When it finishes, every job has a **match score from 0 to 100**:

| Score | Where it goes |
|---|---|
| **90+** | Queued automatically. The agent writes a CV and cover letter for it. |
| **70–89** | **Triage**: you decide. |
| **Below 70** | Kept in **Jobs** but not acted on. |

Run it again whenever you like, for example once a day after your LinkedIn alerts arrive. Jobs it has already seen aren't duplicated.

> Only a few runs can happen at once across everyone using the site. If you're told the site is busy, try again in a few minutes.

---

## 8. Daily workflow

| Page | What you do there |
|---|---|
| **Dashboard** | Totals, the top opportunities and recent runs. Start runs here. |
| **Jobs** | Every job found. Filter by Open, Applied, In process or Closed, and sort by best match or most recent. |
| **Triage** | Jobs scored 70–89. Click **Approve** to have an application written, or **Skip**. |
| **Review** | Finished applications. Open one to read and edit the tailored CV and cover letter, download them as **PDF**, and use **Copy** for answers to the application form's questions. |
| **Inbox** | Click **Sync Gmail** to check Gmail for replies to your applications. Approve the suggested status changes, such as *Interview* or *Rejected*, or dismiss them. It also lists applications with no reply after 30 days. |
| **Upskill** | Click **Build report** for a report of the skills the jobs you're seeing ask for that you're missing, with a learning plan. |
| **Expand** | Reads your public GitHub (from your Profile) when you click **Find new competencies**, and suggests projects or skills to add to your resume. You approve each one. |
| **Settings** | Choose which AI writes your applications, and how many applications each run writes. |

### Applying to a job

1. Open the application on **Review**.
2. Check the CV and cover letter, and edit them if needed.
3. Download the PDFs.
4. Click **Open application page ↗** and apply on the company's site or LinkedIn yourself.
5. Back on the site, click **I submitted this myself**. The job moves to *Applied*, and the Inbox starts watching for replies.

If you decide not to apply, click **Not applying — discard**.

---

## 9. Optional: Sync to Notion

If you track your job hunt in Notion, the site can push your jobs into a Notion database.

1. Create an internal integration at <https://www.notion.so/my-integrations> and copy its token (it starts with `ntn_`).
2. In Notion, open the page that should hold the database, click **⋯ → Connections**, and add your integration.
3. On the site, go to **Profile → Connections → Notion**, paste the token and the page link, then click **Save**.
4. Click **Sync to Notion** whenever you want to update it.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| **"Run agent" is blocked / "complete your profile"** | Add at least your skills and the job titles you want on **Profile**, then save. |
| **LinkedIn options are greyed out** | Connect Gmail first (section 5). |
| **"Gmail rejected the sign-in"** | The app password is wrong or was deleted. Create a new one and save it on **Profile**. |
| **A run finds 0 LinkedIn jobs** | Check that alert emails from `jobalerts-noreply@linkedin.com` are in the connected Gmail and less than 30 days old (section 6). |
| **Very few jobs, or low scores** | Add more titles and skills, widen your cities, or tick **Open to remote**. Switch the source to **Job boards + LinkedIn alerts**. |
| **The link stopped working** | The site runs from the owner's computer, and the link can change. Ask the owner for the current link. |
| **You get signed out** | Sessions last 30 days. Changing your password also signs out your other devices. Just sign in again. |

---

## Privacy

- Your jobs, resume, applications and emails are visible only to you.
- Your Gmail app password and Notion token are stored encrypted. The site only uses them to read mail, never to send or delete it.
- The AI that writes your CV and cover letter sees your resume and the job posting.
- To remove your data, disconnect Gmail and Notion on **Profile**, delete your app password in Google, and ask the site owner to delete your account.
