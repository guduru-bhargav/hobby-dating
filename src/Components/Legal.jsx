import React from "react";
import { Link } from "react-router-dom";
import PublicLayout, { PageHero, Section } from "./PublicLayout";
import { MIN_AGE, SUPPORT_EMAIL } from "../lib/constants";
import "./Legal.css";

// Have these reviewed by a lawyer before launch; they describe what the app does today.
const UPDATED = "5 December 2026";

const Mail = () => <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>;

function LegalPage({ eyebrow, title, children }) {
  return (
    <PublicLayout>
      <PageHero eyebrow={eyebrow} title={title} subtitle={`Last updated ${UPDATED}`} />
      <Section>
        <article className="pub-prose legal">{children}</article>
      </Section>
    </PublicLayout>
  );
}

export function Terms() {
  return (
    <LegalPage eyebrow="Legal" title="Terms of service">
      <p>
        These terms apply when you use Cherish. By creating an account you agree to them, to our{" "}
        <Link to="/privacy">privacy policy</Link> and to our <Link to="/guidelines">community guidelines</Link>.
      </p>

      <h2>Who can use Cherish</h2>
      <ul>
        <li>You must be at least {MIN_AGE} years old.</li>
        <li>You may hold one account, and it must represent you — your real first name, age and photos.</li>
        <li>You may not use Cherish if you have been removed from it before.</li>
      </ul>

      <h2>Your account</h2>
      <p>
        You're responsible for keeping your password safe and for what happens on your account. You can delete
        your account at any time from <strong>Settings → Delete account</strong>; this permanently removes your
        profile, photos, likes, matches and messages.
      </p>

      <h2>Your content</h2>
      <p>
        You keep ownership of the photos and text you add. You give us permission to store and show them to
        other members so the service can work. Don't post anything you don't have the right to share.
      </p>

      <h2>Behaviour</h2>
      <p>
        Follow the <Link to="/guidelines">community guidelines</Link>. We may remove content, limit features or
        close accounts that break them, and we may share information with authorities where the law requires it.
      </p>

      <h2>Meeting people</h2>
      <p>
        Cherish doesn't run criminal background checks or verify identity beyond your email address. You are
        responsible for your own safety when talking to or meeting other members. Read our{" "}
        <Link to="/guidelines#safety">safety tips</Link>.
      </p>

      <h2>The service</h2>
      <p>
        We work to keep Cherish available and secure, but it's provided as is. We may change or stop features,
        and we'll update these terms when we do; continuing to use Cherish after a change means you accept it.
      </p>

      <h2>Contact and grievances</h2>
      <p>
        Questions or complaints about content or these terms: <Mail />. We acknowledge grievances within
        24 hours and aim to resolve them within 15 days.
      </p>
    </LegalPage>
  );
}

export function Privacy() {
  return (
    <LegalPage eyebrow="Legal" title="Privacy policy">
      <p>
        This policy explains what Cherish collects, why, who can see it, and the choices you have. It is written
        to meet India's Digital Personal Data Protection Act, 2023.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li><strong>Account:</strong> email address and password (stored hashed by our authentication provider).</li>
        <li><strong>Profile:</strong> first name, date of birth, gender, who you're interested in, city, PIN code,
          what you're looking for, hobbies, bio, prompt answers and photos.</li>
        <li><strong>Location (optional):</strong> your approximate coordinates, only if you tap "Use my current location".</li>
        <li><strong>Activity:</strong> likes, passes, matches, messages, blocks and reports.</li>
      </ul>

      <h2>What other members see</h2>
      <p>
        Members see your first name, age (not your date of birth), city, what you're looking for, hobbies, bio,
        prompts and photos. They never see your email, PIN code or exact location. Messages are visible only to
        the two people in the conversation.
      </p>

      <h2>Why we use it</h2>
      <ul>
        <li>To show you people who fit your preferences and share your hobbies.</li>
        <li>To let matches message each other.</li>
        <li>To keep the community safe: reviewing reports, enforcing blocks and preventing abuse.</li>
        <li>To send account emails such as verification codes and password resets.</li>
      </ul>
      <p>We don't sell your personal data, and we don't show third-party advertising.</p>

      <h2>Where it's stored</h2>
      <p>
        Your data is stored with our infrastructure provider, Supabase, and the app is served by Vercel. They
        process data only on our behalf.
      </p>

      <h2>Your rights</h2>
      <ul>
        <li><strong>Access and correct:</strong> view and edit your profile at any time in the app.</li>
        <li><strong>Erase:</strong> delete your account from Settings; this removes your profile, photos,
          likes, matches, messages, blocks and reports immediately.</li>
        <li><strong>Withdraw consent:</strong> deleting your account withdraws consent for all processing.</li>
        <li><strong>Complain:</strong> contact us at <Mail />. If you're not satisfied, you may approach the
          Data Protection Board of India.</li>
      </ul>

      <h2>Children</h2>
      <p>Cherish is only for people aged {MIN_AGE} and over. We remove accounts we believe belong to minors.</p>

      <h2>Contact</h2>
      <p>Privacy questions and requests: <Mail />.</p>
    </LegalPage>
  );
}

export function Guidelines() {
  return (
    <LegalPage eyebrow="Community" title="Community guidelines & safety">
      <p>
        Cherish works when people feel safe being themselves. These rules apply to profiles, photos and messages.
        Breaking them can get your account removed.
      </p>

      <h2>Be real</h2>
      <ul>
        <li>Use your own photos and your real first name and age.</li>
        <li>No impersonation, catfishing or duplicate accounts.</li>
        <li>You must be {MIN_AGE} or older. Report anyone who appears younger.</li>
      </ul>

      <h2>Be respectful</h2>
      <ul>
        <li>No harassment, threats, hate speech or bullying.</li>
        <li>No nudity or sexual content in photos, and no unsolicited explicit messages.</li>
        <li>If someone isn't interested, accept it and move on.</li>
      </ul>

      <h2>No scams or selling</h2>
      <ul>
        <li>Never ask members for money, gifts, crypto or bank details.</li>
        <li>No advertising, promotions or links to other services.</li>
      </ul>

      <h2 id="safety">Safety tips</h2>
      <ul>
        <li>Keep conversations on Cherish until you trust someone.</li>
        <li>Never send money or share financial information, however convincing the story.</li>
        <li>Meet for the first time in a busy public place and arrange your own transport.</li>
        <li>Tell a friend where you're going and who you're meeting.</li>
        <li>Trust your instincts — you can leave at any time.</li>
      </ul>

      <h2>Report and block</h2>
      <p>
        Open any profile, or the menu in a chat, and choose <strong>Report or block</strong>. Reports are
        anonymous. Blocking hides you from each other everywhere and ends the conversation. If you are in
        immediate danger, call <strong>112</strong>. For cybercrime in India, call <strong>1930</strong> or visit{" "}
        <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer">cybercrime.gov.in</a>.
      </p>
    </LegalPage>
  );
}
