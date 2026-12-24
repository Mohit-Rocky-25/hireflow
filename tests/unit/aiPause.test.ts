import { describe, expect, it } from 'vitest';
import { pauseMessage, pausesScan } from '@/features/ats/aiPause';

describe('a check stops only when the AI cannot answer', () => {
  it.each(['rate_limited', 'upstream_error', 'invalid_model_output', 'timeout', 'network'])('%s stops the check', (r) => expect(pausesScan(r)).toBe(true));
  it.each(['not_configured', 'not_deployed', 'bad_request', 'rules_only', 'off'])('%s does not', (r) => expect(pausesScan(r)).toBe(false));

  it('drops the "rule engine was used" ending, which is not true while the check waits', () => {
    expect(pauseMessage("Today's HireFlow AI limit is used up, so this used the rule engine alone. AI is back at 00:00 UTC (5:30 AM in India).")).toBe(
      "Today's HireFlow AI limit is used up. AI is back at 00:00 UTC (5:30 AM in India)."
    );
    expect(pauseMessage('HireFlow AI is busy right now, so this scan used the rule engine alone. Try again in a minute.')).toBe('HireFlow AI is busy right now. Try again in a minute.');
  });
});
