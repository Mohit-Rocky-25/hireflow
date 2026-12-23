// What TalentLens says about a resume's privacy, in one place, so no screen promises more than is true:
// scoring runs in the browser; the text leaves it only when the visitor presses "Read with AI"
// (contact details removed first), and a signed-in visitor's results are saved in their account.

export const PRIVACY_STAT = {
  tag: 'Privacy',
  value: 'Your browser',
  label: 'Where scoring runs',
  sub: 'Nothing is sent to AI unless you press “Read with AI”. Then your name, email, phone and links are removed first.',
};

export function reportPrivacyText(usedAi: boolean, savedToAccount: boolean): string {
  const reading = usedAi
    ? 'You asked AI to read this match, so your resume text and the role were sent to a free AI service without your name, email, phone and links. The score itself was worked out in your browser.'
    : 'Your resume was read and scored in your browser. Its text is sent to a free AI service only if you press “Read with AI”, without your name, email, phone and links.';
  return savedToAccount ? `${reading} You are signed in, so this result is saved in your account.` : reading;
}
