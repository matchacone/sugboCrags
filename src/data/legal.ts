/**
 * Terms and privacy summary shown in the app. The terms repeat docs/terms-of-use.md
 * (tests/unit/legal.test.ts keeps them in step); the privacy summary follows docs/privacy-policy.md.
 */
export interface LegalSection {
  title: string;
  body: string;
}

export const LEGAL_UPDATED = '2026-12-27';

export const TERMS: readonly LegalSection[] = [
  { title: 'Who can have an account', body: 'You must be at least 13 years old.' },
  { title: 'Your account', body: 'Use your own email address and keep your password to yourself. You can delete your account at any time in Account & Sync.' },
  { title: 'Your profile and content', body: 'What you write stays yours. You allow SugboCrags to store it and to show it to other climbers as your account settings allow. Your name, handle, bio and home places can be seen by other signed-in climbers, even if your account is private.' },
  { title: 'Not allowed', body: "Do not post content that harasses, threatens or impersonates anyone, is sexual, hateful or unlawful, is spam, or shares another person's private information. Do not try to break or overload the service." },
  { title: 'Reporting and blocking', body: 'You can report a post or a climber to the project team, and block anyone so that neither of you sees the other.' },
  { title: 'Removal', body: 'We may remove content, or close an account, that breaks these terms.' },
  { title: 'Climbing is dangerous', body: "Grades, topos, access notes and other climbers' posts can be wrong or out of date. Check conditions, access and your equipment yourself. You climb at your own risk." },
  { title: 'The service', body: 'SugboCrags is free and non-commercial, and comes without any guarantee. It may change or stop. The logs on your phone stay yours either way.' },
  { title: 'Changes', body: 'If these terms change, the app will show the new date.' },
];

export const PRIVACY: readonly LegalSection[] = [
  { title: 'On your phone', body: 'The guidebook and your logs work without an account and stay on your phone. Signing in does not upload your logs; only turning on sharing does.' },
  { title: 'With an account', body: 'Our server (Supabase, in Singapore) stores your email, your sign-in details and your profile: display name, handle, bio, home region, gym and crag, whether your account is private, and when you accepted the terms.' },
  { title: 'If you share logs', body: 'Off unless you turn it on. We store a copy of your public and followers logs: date, place, title, notes, duration and climbs. Public ones can be read by signed-in climbers, or only by approved followers if your account is private. Private logs are never uploaded, and Stop sharing deletes the copies.' },
  { title: 'Who can see your profile', body: 'Other signed-in climbers can read it, even if your account is private, unless one of you has blocked the other.' },
  { title: 'Follows', body: 'We store who follows whom. Anyone signed in can follow a public account and see its Followers posts; you can remove or block them. A private account approves each follower.' },
  { title: 'Reports and blocks', body: 'We store the reports you send and who you have blocked. Posts from other climbers are shown while you are online and are not saved on your phone.' },
  { title: 'No ads or tracking', body: 'We do not run ads, sell personal data or use tracking tools.' },
  { title: 'Deleting it', body: 'Account & Sync, then Delete account, removes your account and profile from the server.' },
];
