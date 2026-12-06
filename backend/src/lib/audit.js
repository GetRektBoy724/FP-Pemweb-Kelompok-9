export const AUDIT_ACTIONS = {
  ORG_REGISTER: "ORG_REGISTER",
  ORG_VERIFY: "ORG_VERIFY",
  ORG_REJECT: "ORG_REJECT",
  CAMPAIGN_SUBMIT: "CAMPAIGN_SUBMIT",
  CAMPAIGN_REVIEW: "CAMPAIGN_REVIEW",
  CAMPAIGN_PUBLISH: "CAMPAIGN_PUBLISH",
  CAMPAIGN_REJECT: "CAMPAIGN_REJECT",
  CAMPAIGN_CLOSE: "CAMPAIGN_CLOSE",
  DONATION_VERIFY: "DONATION_VERIFY",
  DONATION_REJECT: "DONATION_REJECT",
};

export const AUDIT_ENTITY_TYPES = {
  ORGANIZATION: "ORGANIZATION",
  CAMPAIGN: "CAMPAIGN",
  DONATION: "DONATION",
};

export async function writeAudit(tx, { actorId, action, entityType, entityId, detail }) {
  return tx.auditLog.create({
    data: { actorId, action, entityType, entityId, detail },
  });
}
