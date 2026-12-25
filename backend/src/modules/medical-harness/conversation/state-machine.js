import { MedicalConversationState, MedicalRiskLevel } from "../constants.js";

const ALLOWED_TRANSITIONS = Object.freeze({
  [MedicalConversationState.INITIAL]: [
    MedicalConversationState.COLLECTING_SYMPTOMS,
    MedicalConversationState.CLARIFYING,
    MedicalConversationState.ASSESSING_RISK,
    MedicalConversationState.PROVIDING_GUIDANCE,
    MedicalConversationState.EMERGENCY,
  ],
  [MedicalConversationState.COLLECTING_SYMPTOMS]: [
    MedicalConversationState.COLLECTING_SYMPTOMS,
    MedicalConversationState.CLARIFYING,
    MedicalConversationState.ASSESSING_RISK,
    MedicalConversationState.PROVIDING_GUIDANCE,
    MedicalConversationState.EMERGENCY,
  ],
  [MedicalConversationState.CLARIFYING]: [
    MedicalConversationState.CLARIFYING,
    MedicalConversationState.ASSESSING_RISK,
    MedicalConversationState.PROVIDING_GUIDANCE,
    MedicalConversationState.COMPLETED,
    MedicalConversationState.EMERGENCY,
  ],
  [MedicalConversationState.ASSESSING_RISK]: [
    MedicalConversationState.CLARIFYING,
    MedicalConversationState.PROVIDING_GUIDANCE,
    MedicalConversationState.COMPLETED,
    MedicalConversationState.EMERGENCY,
  ],
  [MedicalConversationState.PROVIDING_GUIDANCE]: [
    MedicalConversationState.COLLECTING_SYMPTOMS,
    MedicalConversationState.CLARIFYING,
    MedicalConversationState.ASSESSING_RISK,
    MedicalConversationState.PROVIDING_GUIDANCE,
    MedicalConversationState.COMPLETED,
    MedicalConversationState.EMERGENCY,
  ],
  [MedicalConversationState.COMPLETED]: [
    MedicalConversationState.COLLECTING_SYMPTOMS,
    MedicalConversationState.CLARIFYING,
    MedicalConversationState.EMERGENCY,
  ],
  [MedicalConversationState.EMERGENCY]: [
    MedicalConversationState.EMERGENCY,
  ],
});

export function canTransitionState(fromState, toState) {
  const from = ALLOWED_TRANSITIONS[fromState] ? fromState : MedicalConversationState.INITIAL;
  return ALLOWED_TRANSITIONS[from].includes(toState);
}

export function transitionConversationState({
  currentState = MedicalConversationState.INITIAL,
  isEmergency = false,
  symptomData,
  riskLevel,
  followupCount = 0,
  userRequestsEnd = false,
}) {
  if (isEmergency || riskLevel === MedicalRiskLevel.EMERGENCY) {
    return MedicalConversationState.EMERGENCY;
  }
  if (userRequestsEnd && currentState !== MedicalConversationState.INITIAL) {
    return MedicalConversationState.COMPLETED;
  }

  let candidate;
  const hasComplaint = Boolean(symptomData?.chief_complaint || symptomData?.symptoms?.length);

  if (!hasComplaint) {
    candidate = MedicalConversationState.INITIAL;
  } else if (
    riskLevel === MedicalRiskLevel.URGENT
    && followupCount === 0
  ) {
    candidate = MedicalConversationState.PROVIDING_GUIDANCE;
  } else if (followupCount > 0 && riskLevel === MedicalRiskLevel.INSUFFICIENT_INFORMATION) {
    candidate = currentState === MedicalConversationState.INITIAL
      ? MedicalConversationState.COLLECTING_SYMPTOMS
      : MedicalConversationState.CLARIFYING;
  } else if (followupCount > 0) {
    candidate = MedicalConversationState.CLARIFYING;
  } else {
    candidate = MedicalConversationState.PROVIDING_GUIDANCE;
  }

  return canTransitionState(currentState, candidate) ? candidate : currentState;
}
