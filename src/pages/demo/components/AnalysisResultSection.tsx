// Loads with the evaluation report only. It brings the TalentLens scoring engine with it, so the company
// and role step opens without downloading the engine and the Build Briefs catalogue.
import React from 'react';
import { AnalysisResultView, type AnalysisResultViewProps } from './AnalysisResultView';
import { roleJdText } from '../talentLensEngine';

export default function AnalysisResultSection(props: Omit<AnalysisResultViewProps, 'jdText'>) {
  const { selectedRole, company } = props;
  const jdText = selectedRole ? selectedRole.fullText || roleJdText(selectedRole, company.name) : undefined;
  return <AnalysisResultView {...props} jdText={jdText} />;
}
