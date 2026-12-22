// What a small client's Microsoft 365 tenant answers when Checkpoint's
// posture scan reads it (1.249.0): a mix of passing, failing and
// review results, so the scan writes evidence, links controls and
// proposes risks as it would at a real client. Used by the robot
// tests with openRobotWindows(..., { realScan: true }).
//
// A Graph path this does not know is left to the fake SharePoint
// (which answers an empty list), as an unlicensed or empty service
// would.
const days = (n) => new Date(Date.now() - n * 86400000).toISOString();

const users = [];
for (let i = 1; i <= 38; i++) users.push({ id: 'u' + i, displayName: 'Staff ' + i, userPrincipalName: 'staff' + i + '@contoso.com', accountEnabled: i !== 37, userType: 'Member', assignedLicenses: i === 38 ? [] : [{ skuId: 'spb' }], createdDateTime: days(400 - i) });
const guests = [
  { id: 'g1', displayName: 'Auditor', userPrincipalName: 'auditor_ext#EXT#@contoso.com', mail: 'a@auditfirm.com.au', createdDateTime: days(40) },
  { id: 'g2', displayName: 'Supplier', userPrincipalName: 'dev_ext#EXT#@contoso.com', mail: 'dev@supplier.com', createdDateTime: days(300) }
];
const admins = ['u1', 'u2', 'u3', 'u4', 'u5'].map((id) => ({ id, displayName: 'Staff ' + id.slice(1), userPrincipalName: 'staff' + id.slice(1) + '@contoso.com' }));

const policies = [
  { id: 'ca1', displayName: 'Require MFA for all users', state: 'enabled', conditions: { users: { includeUsers: ['All'], excludeUsers: [], excludeGroups: ['grp-breakglass'] }, clientAppTypes: ['all'] }, grantControls: { operator: 'OR', builtInControls: ['mfa'] } },
  { id: 'ca2', displayName: 'Block legacy authentication', state: 'enabledForReportingButNotEnforced', conditions: { users: { includeUsers: ['All'] }, clientAppTypes: ['exchangeActiveSync', 'other'] }, grantControls: { operator: 'OR', builtInControls: ['block'] } },
  { id: 'ca3', displayName: 'Admins phishing-resistant MFA', state: 'enabled', conditions: { users: { includeRoles: ['62e90394-69f5-4237-9190-012177145e10'] } }, grantControls: { operator: 'OR', builtInControls: [], authenticationStrength: { id: '00000000-0000-0000-0000-000000000004', displayName: 'Phishing-resistant MFA' } } }
];

const devices = [];
for (let i = 1; i <= 24; i++) devices.push({ id: 'dev' + i, deviceName: 'LAPTOP-' + i, operatingSystem: i % 6 === 0 ? 'iOS' : 'Windows', complianceState: i % 9 === 0 ? 'noncompliant' : 'compliant', lastSyncDateTime: days(i === 20 ? 60 : 1), isEncrypted: i !== 7, jailBroken: 'False' });

export function probeAnswer(method, url) {
  const u = url.split('?')[0];
  const q = decodeURIComponent(url);
  if (u === '/identity/conditionalAccess/policies') return { value: policies };
  if (u.startsWith("/directoryRoles(roleTemplateId='62e90394")) return { value: admins };
  if (u === '/directoryRoles') return { value: [{ id: 'role-ga', displayName: 'Global Administrator' }, { id: 'role-ua', displayName: 'User Administrator' }] };
  if (u === '/directoryRoles/role-ga/members') return { value: admins };
  if (u === '/directoryRoles/role-ua/members') return { value: [{ id: 'u6', displayName: 'Staff 6', userPrincipalName: 'staff6@contoso.com' }] };
  if (/^\/groups\/[^/]+\/transitiveMembers$/.test(u)) return { value: [{ id: 'u1' }] };
  if (u === '/roleManagement/directory/roleAssignmentScheduleInstances') return { value: [{ id: 'a1', assignmentType: 'Assigned' }, { id: 'a2', assignmentType: 'Assigned' }, { id: 'a3', assignmentType: 'Activated' }] };
  if (u === '/roleManagement/directory/roleEligibilityScheduleInstances') return { value: [{ id: 'e1' }, { id: 'e2' }] };
  if (u === '/users' && /userType eq 'Guest'/.test(q)) return { value: guests };
  if (u === '/users') return { value: users };
  if (u === '/identityProtection/riskyUsers') return { value: [{ id: 'u9', userDisplayName: 'Staff 9', riskLevel: 'medium', riskState: 'atRisk', riskLastUpdatedDateTime: days(3) }] };
  if (u === '/deviceManagement/managedDevices') return { value: devices };
  if (u === '/deviceManagement/deviceConfigurations') return { value: [{ id: 'cfg1', displayName: 'Windows baseline' }] };
  if (u === '/deviceManagement/deviceCompliancePolicies') return { value: [{ id: 'cp1', displayName: 'Windows compliance' }] };
  if (u === '/oauth2PermissionGrants') return { value: [{ clientId: 'sp-x', resourceId: 'graph', scope: 'Mail.Read Files.Read.All offline_access', consentType: 'Principal' }] };
  if (/^\/servicePrincipals\/[^/]+$/.test(u)) return { id: 'sp-x', displayName: 'Free PDF Converter', verifiedPublisher: {} };
  if (u === '/admin/sharepoint/settings') return { sharingCapability: 'externalUserAndGuestSharing' };
  /* Real Graph: controlScore has no maximum; it lives on the control profile (1.274.0). */
  if (u === '/security/secureScoreControlProfiles') return { value: [{ id: 'MFARegistrationV2', maxScore: 9 }, { id: 'BlockLegacyAuthentication', maxScore: 8 }] };
  if (u === '/security/secureScores') return { value: [{ currentScore: 41.5, maxScore: 78, createdDateTime: days(1), averageComparativeScores: [{ basis: 'AllTenants', averageScore: 38 }], controlScores: [{ controlName: 'MFARegistrationV2', score: 7 }, { controlName: 'BlockLegacyAuthentication', score: 0 }] }] };
  if (u === '/security/alerts_v2') return { value: [{ id: 'al1', severity: 'high', status: 'newAlert', createdDateTime: days(9), assignedTo: null, serviceSource: 'microsoftDefenderForEndpoint' }] };
  if (u === '/security/incidents') return { value: [{ id: 'in1', severity: 'medium', status: 'active', createdDateTime: days(12), assignedTo: null, classification: 'unknown' }] };
  if (u === '/identityGovernance/accessReviews/definitions') return { value: [] };
  if (u === '/auditLogs/signIns') return { value: [{ id: 's1', clientAppUsed: 'Exchange ActiveSync', userPrincipalName: 'staff12@contoso.com', createdDateTime: days(2), status: { errorCode: 0 } }] };
  return undefined;
}

/* Wraps the fake tenant so the scan's Graph calls get the answers above. */
export function withProbeData(T) {
  const sp = T.route;
  T.route = (method, url, body) => {
    if (method === 'GET' && !/^\/sites\//.test(url)) { const a = probeAnswer(method, url); if (a !== undefined) return JSON.parse(JSON.stringify(a)); }
    return sp(method, url, body);
  };
  return T;
}
