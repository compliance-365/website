// Covers the scheduled monitor's newer posture checks — the ones added
// to close the gap between the 19 checks public/checkpoint/azure/
// PostureMonitor/index.js used to score unattended and the 41+ the
// interactive browser app scores on demand. Without these, a tenant
// running the monitor saw a nightly score computed over a different,
// smaller denominator than a browser scan of the identical tenant, and
// pass->fail drift on any of the missing checks (a Privileged Role
// Administrator gaining a second role, a Conditional Access policy
// disabled) went undetected until someone happened to click Scan.
//
// Two kinds of coverage:
//
// 1. Drift protection for the six register-derived checks (backup, bcp,
//    supplier, policy, audit-review, incident-lessons). index.js's own
//    header comment says "no shared module between the browser bundle
//    and this Function... if you change one, change the other" — true
//    of the Graph-fetching, but the SCORING logic for these six was
//    deliberately ported using the exact same input shape lib.js's own
//    functions take, specifically so the two sides can be fed identical
//    fixtures and asserted equal here — turning "remember to update
//    both by hand" into something a failing test catches instead.
//
// 2. End-to-end tests of runPostureChecks()/runRegisterChecks() against
//    a fake Graph client, for the checks that mine fields off a
//    response another check already fetches (ca-device/ca-risk/ca-sif/
//    ca-tou/ca-cas off the same Conditional Access policy array;
//    oauth-consent off the same OAuth grants array; device-checkin off
//    the same managed-devices array) or make a small number of new
//    calls under a permission already granted (leaver/sod/device-config).
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const monitor = require('../public/checkpoint/azure/PostureMonitor/index.js').__test;
const CheckpointLib = require('../public/checkpoint/lib.js');

const TODAY = '2026-06-15';
const PAST = '2026-01-01';
const FUTURE = '2027-01-01';

function fakeGraph(routes) {
  async function g(path, opts) {
    for (const [re, handler] of routes) {
      const m = path.match(re);
      if (m) return handler(path, opts, m);
    }
    throw new Error('unexpected path in test fake: ' + path);
  }
  async function gAll(path) {
    const page = await g(path);
    return page.value || [];
  }
  return { g, gAll };
}

const NO_OP_SETTINGS = {};

describe('drift protection — register-derived checks agree with lib.js', () => {
  const calendarCases = [
    [],
    [{ category: 'Backup restore test', status: 'Active', nextDue: FUTURE, lastCompleted: PAST }],
    [{ category: 'Backup restore test', status: 'Active', nextDue: PAST, lastCompleted: PAST }],
    [{ category: 'Backup restore test', status: 'Active', nextDue: FUTURE, lastCompleted: '' }],
    [{ category: 'BCP/DR test', status: 'Active', nextDue: FUTURE, lastCompleted: PAST }],
    [{ category: 'Access control review', status: 'Active', nextDue: FUTURE, lastCompleted: PAST }]
  ];

  test('backupCheckResult() matches lib.js across every calendar fixture', () => {
    calendarCases.forEach((cal) => {
      assert.deepEqual(
        monitor.backupCheckResult(cal, TODAY),
        CheckpointLib.backupCheckResult(cal, TODAY),
        JSON.stringify(cal)
      );
    });
  });

  const docsCases = [
    [],
    [{ category: 'Policies & Procedures', tplId: 'bcp-dr-plan', status: 'Approved', nextReview: FUTURE, version: '1.0', owner: 'S. Okafor' }],
    [{ category: 'Policies & Procedures', tplId: 'bcp-dr-plan', status: 'Draft', nextReview: FUTURE, version: '', owner: '' }],
    [{ category: 'Policies & Procedures', tplId: 'bcp-dr-plan', status: 'Approved', nextReview: PAST, version: '1.0', owner: 'S. Okafor' }]
  ];

  test('bcpCheckResult() matches lib.js across combined calendar/docs fixtures', () => {
    calendarCases.forEach((cal) => {
      docsCases.forEach((docs) => {
        assert.deepEqual(
          monitor.bcpCheckResult(cal, docs, TODAY),
          CheckpointLib.bcpCheckResult(cal, docs, TODAY),
          JSON.stringify({ cal, docs })
        );
      });
    });
  });

  const vendorCases = [
    [],
    [{ criticality: 'Critical', lastReviewed: PAST, nextReviewDue: FUTURE }],
    [{ criticality: 'Critical', lastReviewed: PAST, nextReviewDue: PAST }],
    [{ criticality: 'Low', lastReviewed: '', nextReviewDue: '' }],
    [{ criticality: 'Critical', nextReviewDue: FUTURE }, { criticality: 'Low', nextReviewDue: PAST }]
  ];

  test('supplierCheckResult() matches lib.js across every vendor fixture', () => {
    vendorCases.forEach((v) => {
      assert.deepEqual(
        monitor.supplierCheckResult(v, TODAY),
        CheckpointLib.supplierCheckResult(v, TODAY),
        JSON.stringify(v)
      );
    });
  });

  const policyDocsCases = [
    [],
    [{ category: 'Policies & Procedures', status: 'Approved', version: '1.0', owner: 'S. Okafor', nextReview: FUTURE }],
    [{ category: 'Policies & Procedures', status: 'Draft', version: '', owner: '', nextReview: '' }],
    [{ category: 'Policies & Procedures', status: 'Approved', version: '1.0', owner: 'S. Okafor', nextReview: PAST }],
    [{ category: 'Policies & Procedures', status: 'Approved', version: '', owner: 'S. Okafor', nextReview: FUTURE }],
    [{ category: 'Auto-evidence', status: '' }]
  ];

  test('policyCheckResult() matches lib.js across every document fixture', () => {
    policyDocsCases.forEach((docs) => {
      assert.deepEqual(
        monitor.policyCheckResult(docs, TODAY, {}),
        CheckpointLib.policyCheckResult(docs, TODAY, {}),
        JSON.stringify(docs)
      );
    });
  });

  const auditCases = [
    [],
    [{ status: 'Completed', completed: PAST }],
    [{ status: 'Planned', completed: '' }],
    [{ status: 'Completed', completed: '2024-01-01' }],
    [{ status: 'Completed', completed: '2024-01-01' }, { status: 'Completed', completed: PAST }],
    [{ status: 'Completed', completed: PAST, summary: 'Held.' }],
    [{ status: 'Completed', completed: PAST, summary: '   ', results: {} }],
    [{ status: 'Completed', completed: PAST, results: { 'clause|4.1': { r: 'C' } } }],
    [{ status: 'Completed', completed: PAST, results: { 'clause|4.1': { note: 'n' } } }, { status: 'Completed', completed: '2024-01-01', summary: 'Held.' }]
  ];

  test('independentReviewResult() matches lib.js across every audit fixture', () => {
    auditCases.forEach((audits) => {
      assert.deepEqual(
        monitor.independentReviewResult(audits, TODAY),
        CheckpointLib.independentReviewResult(audits, TODAY),
        JSON.stringify(audits)
      );
    });
  });

  const incidentCases = [
    [],
    [{ status: 'Closed', severity: 'High', rootCause: 'Phishing', lessonsLearned: 'MFA rollout' }],
    [{ status: 'Open', severity: 'High', rootCause: '', lessonsLearned: '' }],
    [{ status: 'Closed', severity: 'Critical', rootCause: '', lessonsLearned: '' }],
    [{ status: 'Closed', severity: 'Low', rootCause: '', lessonsLearned: '' }]
  ];

  test('incidentLessonsResult() matches lib.js across every incident fixture', () => {
    incidentCases.forEach((incidents) => {
      assert.deepEqual(
        monitor.incidentLessonsResult(incidents),
        CheckpointLib.incidentLessonsResult(incidents),
        JSON.stringify(incidents)
      );
    });
  });
});

describe('runPostureChecks() — Conditional Access mining (ca-device/ca-risk/ca-sif/ca-tou/ca-cas)', () => {
  function graphWithPolicies(policies) {
    return fakeGraph([
      [/^\/identity\/conditionalAccess\/policies$/, () => ({ value: policies })],
      [/^\/directoryRoles\(roleTemplateId=/, () => ({ value: [] })],
      [/^\/roleManagement\/directory\/roleAssignmentScheduleInstances/, () => ({ value: [] })],
      [/^\/roleManagement\/directory\/roleEligibilityScheduleInstances/, () => ({ value: [] })],
      [/^\/users\?\$select=id,displayName,userPrincipalName,accountEnabled/, () => ({ value: [] })],
      [/^\/directoryRoles\?\$select/, () => ({ value: [] })],
      [/^\/users\?\$filter=userType/, () => ({ value: [] })],
      [/^\/identityProtection\/riskyUsers/, () => ({ value: [] })],
      [/^\/deviceManagement\/managedDevices/, () => ({ value: [] })],
      [/^\/deviceManagement\/deviceCompliancePolicies/, () => ({ value: [] })],
      [/^\/deviceManagement\/deviceConfigurations/, () => ({ value: [] })],
      [/^\/oauth2PermissionGrants/, () => ({ value: [] })],
      [/^\/identityGovernance\/accessReviews\/definitions/, () => ({ value: [] })],
      [/^\/security\/secureScores/, () => ({ value: [] })]
    ]);
  }

  test('an all-apps device-compliance policy passes ca-device', async () => {
    const { g, gAll } = graphWithPolicies([{
      state: 'enabled',
      conditions: { applications: { includeApplications: ['All'] } },
      grantControls: { builtInControls: ['compliantDevice'] }
    }]);
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['ca-device'], 'pass');
  });

  test('device compliance on some but not all apps is a review', async () => {
    const { g, gAll } = graphWithPolicies([{
      state: 'enabled',
      conditions: { applications: { includeApplications: ['app-1'] } },
      grantControls: { builtInControls: ['compliantDevice'] }
    }]);
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['ca-device'], 'review');
  });

  test('no policies at all fails ca-device and ca-sif, but reviews ca-tou/ca-cas', async () => {
    const { g, gAll } = graphWithPolicies([]);
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['ca-device'], 'fail');
    assert.equal(results['ca-sif'], 'fail');
    assert.equal(results['ca-tou'], 'review');
    assert.equal(results['ca-cas'], 'review');
  });

  test('sign-in-risk AND user-risk enforced passes ca-risk; only one is a review', async () => {
    const both = [{
      state: 'enabled',
      conditions: { signInRiskLevels: ['high'], userRiskLevels: ['high'] },
      grantControls: { builtInControls: ['block'] }
    }];
    let r = await monitor.runPostureChecks(...Object.values(graphWithPolicies(both)), NO_OP_SETTINGS);
    assert.equal(r.results['ca-risk'], 'pass');

    const oneOnly = [{ state: 'enabled', conditions: { signInRiskLevels: ['high'] }, grantControls: { builtInControls: ['block'] } }];
    r = await monitor.runPostureChecks(...Object.values(graphWithPolicies(oneOnly)), NO_OP_SETTINGS);
    assert.equal(r.results['ca-risk'], 'review');
  });

  test('sign-in frequency scoped to a privileged role passes ca-sif', async () => {
    const { g, gAll } = graphWithPolicies([{
      state: 'enabled',
      conditions: { users: { includeRoles: ['role-1'] } },
      sessionControls: { signInFrequency: { isEnabled: true } }
    }]);
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['ca-sif'], 'pass');
  });

  test('Terms of Use required passes ca-tou', async () => {
    const { g, gAll } = graphWithPolicies([{ state: 'enabled', grantControls: { termsOfUse: ['tou-1'] } }]);
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['ca-tou'], 'pass');
  });

  test('Defender for Cloud Apps session control enabled passes ca-cas', async () => {
    const { g, gAll } = graphWithPolicies([{
      state: 'enabled',
      sessionControls: { cloudAppSecurity: { isEnabled: true } }
    }]);
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['ca-cas'], 'pass');
  });

  test('a disabled policy is ignored by every CA-mining check', async () => {
    const { g, gAll } = graphWithPolicies([{
      state: 'disabled',
      conditions: { applications: { includeApplications: ['All'] }, signInRiskLevels: ['high'], userRiskLevels: ['high'], users: { includeRoles: ['role-1'] } },
      grantControls: { builtInControls: ['compliantDevice', 'block'], termsOfUse: ['tou-1'] },
      sessionControls: { signInFrequency: { isEnabled: true }, cloudAppSecurity: { isEnabled: true } }
    }]);
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['ca-device'], 'fail');
    assert.equal(results['ca-risk'], 'fail');
    assert.equal(results['ca-sif'], 'fail');
    assert.equal(results['ca-tou'], 'review');
    assert.equal(results['ca-cas'], 'review');
  });
});

describe('runPostureChecks() — leaver and sod share one directory-role read', () => {
  function graphWithDirectory(users, roles, membersByRole) {
    return fakeGraph([
      [/^\/identity\/conditionalAccess\/policies$/, () => ({ value: [] })],
      [/^\/users\?\$select=id,displayName,userPrincipalName,accountEnabled/, () => ({ value: users })],
      [/^\/directoryRoles\?\$select/, () => ({ value: roles })],
      [/^\/directoryRoles\/([^/]+)\/members/, (path, opts, m) => ({ value: membersByRole[m[1]] || [] })],
      [/^\/directoryRoles\(roleTemplateId=/, () => ({ value: [] })],
      [/^\/roleManagement\/directory\/roleAssignmentScheduleInstances/, () => ({ value: [] })],
      [/^\/roleManagement\/directory\/roleEligibilityScheduleInstances/, () => ({ value: [] })],
      [/^\/users\?\$filter=userType/, () => ({ value: [] })],
      [/^\/identityProtection\/riskyUsers/, () => ({ value: [] })],
      [/^\/deviceManagement\/managedDevices/, () => ({ value: [] })],
      [/^\/deviceManagement\/deviceCompliancePolicies/, () => ({ value: [] })],
      [/^\/deviceManagement\/deviceConfigurations/, () => ({ value: [] })],
      [/^\/oauth2PermissionGrants/, () => ({ value: [] })],
      [/^\/identityGovernance\/accessReviews\/definitions/, () => ({ value: [] })],
      [/^\/security\/secureScores/, () => ({ value: [] })]
    ]);
  }

  test('a disabled account with no privileged role or licence passes leaver', async () => {
    const users = [{ id: 'u1', userType: 'Member', accountEnabled: false, assignedLicenses: [] }];
    const { g, gAll } = graphWithDirectory(users, [], {});
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results.leaver, 'pass');
  });

  test('a disabled account still holding a privileged role fails leaver', async () => {
    const users = [{ id: 'u1', userType: 'Member', accountEnabled: false, assignedLicenses: [] }];
    const roles = [{ id: 'role-pra', displayName: 'Privileged Role Administrator' }];
    const membersByRole = { 'role-pra': [{ id: 'u1', displayName: 'Departed User' }] };
    const { g, gAll } = graphWithDirectory(users, roles, membersByRole);
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results.leaver, 'fail');
  });

  test('a disabled account still licensed (no privileged role) is a review', async () => {
    const users = [{ id: 'u1', userType: 'Member', accountEnabled: false, assignedLicenses: [{ skuId: 'x' }] }];
    const { g, gAll } = graphWithDirectory(users, [], {});
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results.leaver, 'review');
  });

  test('a Privileged Role Administrator holding another role fails sod', async () => {
    const roles = [
      { id: 'role-pra', displayName: 'Privileged Role Administrator' },
      { id: 'role-ua', displayName: 'User Administrator' }
    ];
    const membersByRole = {
      'role-pra': [{ id: 'u1', displayName: 'Alex' }],
      'role-ua': [{ id: 'u1', displayName: 'Alex' }]
    };
    const { g, gAll } = graphWithDirectory([], roles, membersByRole);
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results.sod, 'fail');
  });

  test('a Privileged Role Administrator holding no other role passes sod', async () => {
    const roles = [{ id: 'role-pra', displayName: 'Privileged Role Administrator' }];
    const membersByRole = { 'role-pra': [{ id: 'u1', displayName: 'Alex' }] };
    const { g, gAll } = graphWithDirectory([], roles, membersByRole);
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results.sod, 'pass');
  });

  test('no readable role data at all leaves sod manual', async () => {
    const { g, gAll } = graphWithDirectory([], [], {});
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results.sod, 'manual');
  });
});

describe('runPostureChecks() — device-checkin, device-config, oauth-consent', () => {
  function graphWith({ devices = [], deviceConfigs = [], grants = [] }) {
    return fakeGraph([
      [/^\/identity\/conditionalAccess\/policies$/, () => ({ value: [] })],
      [/^\/users\?\$select=id,displayName,userPrincipalName,accountEnabled/, () => ({ value: [] })],
      [/^\/directoryRoles\?\$select/, () => ({ value: [] })],
      [/^\/directoryRoles\(roleTemplateId=/, () => ({ value: [] })],
      [/^\/roleManagement\/directory\/roleAssignmentScheduleInstances/, () => ({ value: [] })],
      [/^\/roleManagement\/directory\/roleEligibilityScheduleInstances/, () => ({ value: [] })],
      [/^\/users\?\$filter=userType/, () => ({ value: [] })],
      [/^\/identityProtection\/riskyUsers/, () => ({ value: [] })],
      [/^\/deviceManagement\/managedDevices/, () => ({ value: devices })],
      [/^\/deviceManagement\/deviceCompliancePolicies/, () => ({ value: [] })],
      [/^\/deviceManagement\/deviceConfigurations/, () => ({ value: deviceConfigs })],
      [/^\/oauth2PermissionGrants/, () => ({ value: grants })],
      [/^\/identityGovernance\/accessReviews\/definitions/, () => ({ value: [] })],
      [/^\/security\/secureScores/, () => ({ value: [] })]
    ]);
  }

  test('all devices recently checked in passes device-checkin', async () => {
    const devices = [{ complianceState: 'compliant', lastSyncDateTime: new Date().toISOString() }];
    const { g, gAll } = graphWith({ devices });
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['device-checkin'], 'pass');
  });

  test('a device that never checked in fails device-checkin once past 10% of the fleet', async () => {
    const devices = [{ complianceState: 'compliant', lastSyncDateTime: null }];
    const { g, gAll } = graphWith({ devices });
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['device-checkin'], 'fail');
  });

  test('zero classic device configuration profiles is manual, not fail', async () => {
    const { g, gAll } = graphWith({ deviceConfigs: [] });
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['device-config'], 'manual');
  });

  test('at least one device configuration profile passes device-config', async () => {
    const { g, gAll } = graphWith({ deviceConfigs: [{ id: 'c1' }] });
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['device-config'], 'pass');
  });

  test('a high-privilege grant consented to directly by an end user fails oauth-consent', async () => {
    const grants = [{ scope: 'Mail.ReadWrite', consentType: 'Principal' }];
    const { g, gAll } = graphWith({ grants });
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['oauth-consent'], 'review');
  });

  test('the same high-privilege grant admin-consented passes oauth-consent', async () => {
    const grants = [{ scope: 'Mail.ReadWrite', consentType: 'AllPrincipals' }];
    const { g, gAll } = graphWith({ grants });
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['oauth-consent'], 'pass');
  });
});

describe('runPostureChecks() — xdr-incidents, privacy-srr, lifecycle-workflows', () => {
  function graphWith({ incidents = [], srrs = [], workflows = [], devices = [] } = {}) {
    return fakeGraph([
      [/^\/identity\/conditionalAccess\/policies$/, () => ({ value: [] })],
      [/^\/users\?\$select=id,displayName,userPrincipalName,accountEnabled/, () => ({ value: [] })],
      [/^\/directoryRoles\?\$select/, () => ({ value: [] })],
      [/^\/directoryRoles\(roleTemplateId=/, () => ({ value: [] })],
      [/^\/roleManagement\/directory\/roleAssignmentScheduleInstances/, () => ({ value: [] })],
      [/^\/roleManagement\/directory\/roleEligibilityScheduleInstances/, () => ({ value: [] })],
      [/^\/users\?\$filter=userType/, () => ({ value: [] })],
      [/^\/identityProtection\/riskyUsers/, () => ({ value: [] })],
      [/^\/deviceManagement\/managedDevices/, () => ({ value: devices })],
      [/^\/deviceManagement\/deviceCompliancePolicies/, () => ({ value: [] })],
      [/^\/deviceManagement\/deviceConfigurations/, () => ({ value: [] })],
      [/^\/oauth2PermissionGrants/, () => ({ value: [] })],
      [/^\/identityGovernance\/accessReviews\/definitions/, () => ({ value: [] })],
      [/^\/security\/secureScores/, () => ({ value: [] })],
      [/^\/security\/incidents/, () => ({ value: incidents })],
      [/^\/security\/subjectRightsRequests/, () => ({ value: srrs })],
      [/^\/identityGovernance\/lifecycleWorkflows\/workflows/, () => ({ value: workflows })]
    ]);
  }

  test('no active incidents passes xdr-incidents when devices are enrolled', async () => {
    const { g, gAll } = graphWith({ incidents: [], devices: [{ deviceName: 'L1', operatingSystem: 'Windows', complianceState: 'compliant' }] });
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['xdr-incidents'], 'pass');
  });

  test('no active incidents and no enrolled devices is Manual, since nothing can be assessed (1.278.0)', async () => {
    const { g, gAll } = graphWith({ incidents: [] });
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['xdr-incidents'], 'manual');
  });

  test('a high-severity incident overdue its triage window fails xdr-incidents', async () => {
    const incidents = [{ status: 'active', severity: 'high', createdDateTime: new Date(Date.now() - 10 * 86400000).toISOString(), assignedTo: 'someone' }];
    const { g, gAll } = graphWith({ incidents });
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['xdr-incidents'], 'fail');
  });

  test('an unassigned high-severity incident within the window is a review, not a fail', async () => {
    const incidents = [{ status: 'active', severity: 'high', createdDateTime: new Date().toISOString(), assignedTo: '' }];
    const { g, gAll } = graphWith({ incidents });
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['xdr-incidents'], 'review');
  });

  test('no open subject rights requests passes privacy-srr', async () => {
    const { g, gAll } = graphWith({ srrs: [] });
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['privacy-srr'], 'pass');
  });

  test('an open request past its due date fails privacy-srr', async () => {
    const srrs = [{ status: 'active', dueDateTime: PAST }];
    const { g, gAll } = graphWith({ srrs });
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['privacy-srr'], 'fail');
  });

  test('a closed request past its recorded due date does not count as open', async () => {
    const srrs = [{ status: 'closed', dueDateTime: PAST }];
    const { g, gAll } = graphWith({ srrs });
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['privacy-srr'], 'pass');
  });

  test('joiner and leaver both automated and enabled passes lifecycle-workflows', async () => {
    const workflows = [{ isEnabled: true, category: 'joiner' }, { isEnabled: true, category: 'leaver' }];
    const { g, gAll } = graphWith({ workflows });
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['lifecycle-workflows'], 'pass');
  });

  test('only one of joiner/leaver automated is a review', async () => {
    const workflows = [{ isEnabled: true, category: 'joiner' }];
    const { g, gAll } = graphWith({ workflows });
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['lifecycle-workflows'], 'review');
  });

  test('no Lifecycle Workflows configured fails, not manual — this Function does no capability probing', async () => {
    const { g, gAll } = graphWith({ workflows: [] });
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['lifecycle-workflows'], 'fail');
  });

  test('a disabled workflow in the right category is ignored', async () => {
    const workflows = [{ isEnabled: false, category: 'joiner' }, { isEnabled: false, category: 'leaver' }];
    const { g, gAll } = graphWith({ workflows });
    const { results } = await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS);
    assert.equal(results['lifecycle-workflows'], 'fail');
  });
});

describe('runRegisterChecks() — end to end against a fake SharePoint site', () => {
  function graphWithLists(listRows) {
    async function g(path) {
      for (const [listId, rows] of Object.entries(listRows)) {
        if (new RegExp('/lists/' + listId + '/items').test(path)) return { value: rows.map((f) => ({ fields: f })) };
      }
      throw new Error('unexpected path in test fake: ' + path);
    }
    async function gAll(path) { return (await g(path)).value || []; }
    return { g, gAll };
  }

  const optionalAllLists = { Calendar: 'cal', Documents: null, Vendors: 'ven', Audits: 'aud', Incidents: 'inc' };
  const ctx = () => ({ log: Object.assign(() => {}, { error: () => {} }) });

  test('an empty tenant scores every register check manual, never fail', async () => {
    const { g, gAll } = graphWithLists({ cal: [], ven: [], aud: [], inc: [] });
    const results = {}, notes = {};
    await monitor.runRegisterChecks(g, gAll, ctx(), 'site', optionalAllLists, {}, results, notes, TODAY);
    assert.equal(results.backup, 'manual');
    assert.equal(results.bcp, 'manual');
    assert.equal(results.supplier, 'manual');
    assert.equal(results.policy, 'manual');
    assert.equal(results['audit-review'], 'manual');
    assert.equal(results['incident-lessons'], 'manual');
  });

  test('a populated, healthy tenant passes every register check', async () => {
    const { g, gAll } = graphWithLists({
      cal: [{ Category: 'Backup restore test', Status: 'Active', NextDue: FUTURE, LastCompleted: PAST }],
      ven: [{ Criticality: 'Critical', LastReviewed: PAST, NextReviewDue: FUTURE }],
      aud: [{ Status: 'Completed', CompletedDate: PAST, Summary: 'Audit held.' }],
      inc: [{ Status: 'Closed', Severity: 'High', RootCause: 'Phishing', LessonsLearned: 'Rolled out phishing-resistant MFA' }]
    });
    const results = {}, notes = {};
    await monitor.runRegisterChecks(g, gAll, ctx(), 'site', optionalAllLists, {}, results, notes, TODAY);
    assert.equal(results.backup, 'pass');
    assert.equal(results.supplier, 'pass');
    assert.equal(results['audit-review'], 'pass');
    assert.equal(results['incident-lessons'], 'pass');
  });

  test('an overdue backup restore test fails, not reviews', async () => {
    const { g, gAll } = graphWithLists({
      cal: [{ Category: 'Backup restore test', Status: 'Active', NextDue: PAST, LastCompleted: PAST }],
      ven: [], aud: [], inc: []
    });
    const results = {}, notes = {};
    await monitor.runRegisterChecks(g, gAll, ctx(), 'site', optionalAllLists, {}, results, notes, TODAY);
    assert.equal(results.backup, 'fail');
  });

  test('an unresolved list (no Calendar/Vendors/Audits/Incidents) degrades every register check to manual, not a throw', async () => {
    const { g, gAll } = graphWithLists({});
    const results = {}, notes = {};
    await assert.doesNotReject(() =>
      monitor.runRegisterChecks(g, gAll, ctx(), 'site', { Calendar: null, Documents: null, Vendors: null, Audits: null, Incidents: null }, {}, results, notes, TODAY)
    );
    assert.equal(results.backup, 'manual');
    assert.equal(results.supplier, 'manual');
    assert.equal(results['audit-review'], 'manual');
    assert.equal(results['incident-lessons'], 'manual');
  });
});

describe('SCORED_CHECK_IDS / CHECK_LABELS', () => {
  test('the pinned check count reflects every batch added so far', () => {
    // 19 original + 16 no-new-permission (five CA-mining checks,
    // oauth-consent, leaver, sod, device-checkin, device-config, and six
    // register-derived checks) + 3 needing a new application permission
    // (xdr-incidents, privacy-srr, lifecycle-workflows). 'retention' is
    // deliberately NOT here and never will be — RecordsManagement.Read.All
    // has no Application permission type at all in Entra ID, a Microsoft
    // platform limitation rather than a scoping choice. Deliberately
    // pinned, same reasoning as store.js's CHECK_DEFS.length test —
    // adding a check id here should be a visible, deliberate diff, not
    // something that silently drifts out of sync with what the browser
    // app scores.
    // 38 -> 40 when 'legacy-auth-observed' and 'priv-role-changes' were
    // added (AuditLog.Read.All) — the first checks here that read what
    // the tenant DID rather than how it is CONFIGURED. Worth the new
    // permission precisely in this Function: a legacy sign-in succeeding
    // overnight is exactly what an unattended monitor should email
    // about, and it is invisible to every configuration check in the
    // file.
    // 40 -> 44 with the endpoint-state and account-hygiene batch:
    // device-encryption and device-jailbroken are mined from the same
    // managedDevices response the device check already fetches, and
    // dormant-accounts/mfa-registration spend the AuditLog.Read.All
    // permission the audit-log pair already added — four more scored
    // checks for no new consent decision at all.
    // 44 -> 45 with 'ca-insider' (1.264.0): insiderRiskLevels off the
    // Conditional Access policy array already read. No new scope.
    // 45 -> 49 in 1.266.0 (four Entra settings checks).
    // 49 -> 50 in 1.270.0 (mdi-health).
    // 50 -> 52 in 1.271.0 (app-protection, risky-sp).
    // 52 -> 53 in 1.272.0 (ediscovery; the DLP read is user-scoped so only the browser scan runs it).
    // 53 -> 55 in 1.278.0 (update-rings, enrol-restrict).
    assert.equal(monitor.SCORED_CHECK_IDS.length, 60);
    assert.ok(monitor.SCORED_CHECK_IDS.indexOf('retention') === -1, 'retention can never be scored unattended');
  });

  test('every scored check id has a drift-alert label', () => {
    monitor.SCORED_CHECK_IDS.forEach((id) => {
      assert.ok(monitor.CHECK_LABELS[id], 'missing CHECK_LABELS entry for ' + id);
    });
  });

  test('no duplicate ids', () => {
    assert.equal(new Set(monitor.SCORED_CHECK_IDS).size, monitor.SCORED_CHECK_IDS.length);
  });
});

/* The monitor's drift rule and lib.js's scanDrift() are two hand-ported
   copies of the same ranking (see isDowngrade()'s comment in index.js).
   They decide different things — the monitor decides whether to write an
   acknowledgeable Alert row and email it, the browser decides which
   group a check appears under on the scan view's drift card — but they
   must never disagree about the underlying question of whether a control
   got worse. Asserted across every ordered pair, rather than on a
   handful of cases, because the pairs that would actually go wrong are
   the awkward ones: anything involving 'manual', and anything involving
   a status neither side recognises. */
describe('drift protection — monitor drift agrees with lib.js scanDrift()', () => {
  const STATUSES = ['pass', 'review', 'fail', 'manual', 'unknown-status'];

  for (const from of STATUSES) {
    for (const to of STATUSES) {
      test(`${from} -> ${to}`, () => {
        const drift = CheckpointLib.scanDrift({ c: from }, { c: to });
        const libSaysRegression = drift.regressed.some((d) => d.id === 'c');
        assert.equal(monitor.isDowngrade(from, to), libSaysRegression,
          `isDowngrade(${from}, ${to}) must match scanDrift()'s "regressed" grading`);
      });
    }
  }

  test('a check absent from either scan is never a downgrade', () => {
    // A newly added check has no previous result, and a removed one has
    // no current result. Alerting on either would fill the queue on the
    // first run after a release rather than on an actual change.
    assert.equal(monitor.isDowngrade(undefined, 'fail'), false);
    assert.equal(monitor.isDowngrade('pass', undefined), false);
    assert.equal(CheckpointLib.scanDrift({}, { c: 'fail' }).regressed.length, 0);
    assert.equal(CheckpointLib.scanDrift({ c: 'pass' }, {}).regressed.length, 0);
  });

  test('the degradations the old pass-only rule missed now alert', () => {
    // The regression this whole change exists for: before isDowngrade(),
    // a control could walk pass -> review -> fail across two monitor runs
    // without raising an alert on either step.
    assert.equal(monitor.isDowngrade('pass', 'review'), true);
    assert.equal(monitor.isDowngrade('review', 'fail'), true);
  });

  test('losing readability is not a degradation in either direction', () => {
    // A licence lapse or a lost app role, not a control change.
    assert.equal(monitor.isDowngrade('pass', 'manual'), false);
    assert.equal(monitor.isDowngrade('manual', 'fail'), false);
  });
});

/* The two Entra audit-log checks, end to end through the monitor's own
   runPostureChecks() against a fake Graph — and asserted against
   lib.js's pure functions on the identical fixture, since index.js's
   copies are hand-ported (the file's own header: "if you change one,
   change the other"). These are the only checks in the suite whose
   answer can contradict a passing configuration check, so the grading
   boundaries and the licence-gap behaviour both matter. */
describe('runPostureChecks() — legacy-auth-observed, priv-role-changes', () => {
  const ok = (app, upn) => ({ clientAppUsed: app, status: { errorCode: 0 }, userPrincipalName: upn });
  const blocked = (app) => ({ clientAppUsed: app, status: { errorCode: 53003 } });

  function graphWith({ signIns = [], audits = [], signInError = null, auditError = null } = {}) {
    return fakeGraph([
      [/^\/identity\/conditionalAccess\/policies$/, () => ({ value: [] })],
      [/^\/users\?\$select=id,displayName,userPrincipalName,accountEnabled/, () => ({ value: [] })],
      [/^\/directoryRoles\?\$select/, () => ({ value: [] })],
      [/^\/directoryRoles\(roleTemplateId=/, () => ({ value: [] })],
      [/^\/roleManagement\/directory\/roleAssignmentScheduleInstances/, () => ({ value: [] })],
      [/^\/roleManagement\/directory\/roleEligibilityScheduleInstances/, () => ({ value: [] })],
      [/^\/users\?\$filter=userType/, () => ({ value: [] })],
      [/^\/identityProtection\/riskyUsers/, () => ({ value: [] })],
      [/^\/deviceManagement\/managedDevices/, () => ({ value: [] })],
      [/^\/deviceManagement\/deviceCompliancePolicies/, () => ({ value: [] })],
      [/^\/deviceManagement\/deviceConfigurations/, () => ({ value: [] })],
      [/^\/oauth2PermissionGrants/, () => ({ value: [] })],
      [/^\/identityGovernance\/accessReviews\/definitions/, () => ({ value: [] })],
      [/^\/security\/secureScores/, () => ({ value: [] })],
      [/^\/security\/incidents/, () => ({ value: [] })],
      [/^\/security\/subjectRightsRequests/, () => ({ value: [] })],
      [/^\/identityGovernance\/lifecycleWorkflows\/workflows/, () => ({ value: [] })],
      [/^\/auditLogs\/signIns/, (path) => {
        if (signInError) throw signInError;
        // The success-only query carries the extra errorCode filter; the
        // monitor asks for successes SEPARATELY precisely so a capped
        // scan of all attempts can never decide the fail/not-fail grade.
        const successOnly = decodeURIComponent(path).includes('status/errorCode eq 0');
        return { value: successOnly ? signIns.filter((r) => r.status && r.status.errorCode === 0) : signIns };
      }],
      [/^\/auditLogs\/directoryAudits/, () => {
        if (auditError) throw auditError;
        return { value: audits };
      }]
    ]);
  }

  const run = async (opts) => {
    const { g, gAll } = graphWith(opts);
    return (await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS)).results;
  };

  test('no legacy sign-ins passes, and agrees with lib.js', async () => {
    const results = await run({ signIns: [] });
    assert.equal(results['legacy-auth-observed'], 'pass');
    assert.equal(CheckpointLib.legacyAuthObservedResult([]).result, 'pass');
  });

  test('a successful legacy sign-in fails, and agrees with lib.js', async () => {
    const signIns = [ok('IMAP4', 'svc@x.test'), blocked('POP3')];
    const results = await run({ signIns });
    assert.equal(results['legacy-auth-observed'], 'fail');
    assert.equal(CheckpointLib.legacyAuthObservedResult(signIns).result, 'fail');
  });

  test('blocked attempts alone are review on both sides, never fail', async () => {
    const signIns = [blocked('Other clients'), blocked('POP3')];
    const results = await run({ signIns });
    assert.equal(results['legacy-auth-observed'], 'review');
    assert.equal(CheckpointLib.legacyAuthObservedResult(signIns).result, 'review');
  });

  test('a 403 on sign-in logs is manual, not review', async () => {
    // Sign-in logs need Entra ID P1 AND a reports-reading role. Every
    // other check in the monitor degrades a permission error to 'review',
    // which would cost a free-tier tenant half a point every night for a
    // question it was never able to answer. score() excludes 'manual'
    // from the denominator; that is the honest answer here.
    const err = new Error('Graph 403'); err.status = 403;
    const results = await run({ signInError: err });
    assert.equal(results['legacy-auth-observed'], 'manual');
  });

  test('a non-permission error on sign-in logs is still review', async () => {
    const err = new Error('Graph 500'); err.status = 500;
    const results = await run({ signInError: err });
    assert.equal(results['legacy-auth-observed'], 'review');
  });

  test('no privileged role changes passes, and agrees with lib.js', async () => {
    const results = await run({ audits: [] });
    assert.equal(results['priv-role-changes'], 'pass');
    assert.equal(CheckpointLib.privRoleChangeResult([]).result, 'pass');
  });

  test('a privileged role change is review, and agrees with lib.js', async () => {
    const audits = [{
      activityDisplayName: 'Add member to role',
      activityDateTime: '2026-06-01T00:00:00Z',
      initiatedBy: { user: { userPrincipalName: 'admin@x.test' } },
      targetResources: [{ type: 'User', userPrincipalName: 'b@x.test' }, { type: 'Role', displayName: 'Global Administrator' }]
    }];
    const results = await run({ audits });
    assert.equal(results['priv-role-changes'], 'review');
    assert.equal(CheckpointLib.privRoleChangeResult(audits).result, 'review');
  });

  test('self-service PIM activations are excluded on both sides', async () => {
    const audits = [{
      activityDisplayName: 'Add member to role completed (PIM activation)',
      activityDateTime: '2026-06-01T00:00:00Z',
      initiatedBy: { user: { userPrincipalName: 'a@x.test' } },
      targetResources: [{ type: 'User', userPrincipalName: 'a@x.test' }, { type: 'Role', displayName: 'Global Administrator' }]
    }];
    const results = await run({ audits });
    assert.equal(results['priv-role-changes'], 'pass');
    assert.equal(CheckpointLib.privRoleChangeResult(audits).result, 'pass');
    // The two exclusion regexes are separate hand-ported copies, so
    // compare them directly rather than trusting that both sides
    // happened to agree on this one fixture.
    assert.equal(String(monitor.PRIV_ROLE_ACTIVITY_EXCLUDE), String(CheckpointLib.PRIV_ROLE_ACTIVITY_EXCLUDE));
  });

  test('a 403 on directory audits is manual, not review', async () => {
    const err = new Error('Graph 403'); err.status = 403;
    const results = await run({ auditError: err });
    assert.equal(results['priv-role-changes'], 'manual');
  });
});

describe('gCapped() — the sign-in log is the one unbounded Graph resource here', () => {
  // The shared client's gAll() follows every nextLink. That is fine for
  // configuration collections, whose size is bounded by how the tenant is
  // set up; a sign-in log is bounded by how much TRAFFIC it receives, and
  // a tenant under a credential-stuffing run against IMAP can have
  // hundreds of thousands of rows in a 30-day window.
  const pager = (total, pageSize) => async (url) => {
    const from = Number(new URL('http://x/' + url.replace(/^\//, '')).searchParams.get('skip') || 0);
    const rows = Array.from({ length: Math.min(pageSize, total - from) }, (_, i) => ({ id: from + i }));
    const next = from + rows.length < total ? '/p?skip=' + (from + rows.length) : null;
    return next ? { value: rows, '@odata.nextLink': next } : { value: rows };
  };

  test('stops at the cap and says so', async () => {
    const r = await monitor.gCapped(pager(1000, 100), '/p?skip=0', 250);
    assert.equal(r.rows.length, 250);
    assert.equal(r.truncated, true);
  });

  test('a result that fits is not reported as truncated', async () => {
    const r = await monitor.gCapped(pager(180, 100), '/p?skip=0', 250);
    assert.equal(r.rows.length, 180);
    assert.equal(r.truncated, false);
  });

  test('a result landing exactly on the cap with nothing after it is not truncated', async () => {
    // The boundary that would otherwise report a complete result as
    // partial, sending a misleading "lower bound" caveat into the note.
    const r = await monitor.gCapped(pager(250, 250), '/p?skip=0', 250);
    assert.equal(r.rows.length, 250);
    assert.equal(r.truncated, false);
  });
});

/* The endpoint-state and account-hygiene batch, end to end through the
   monitor's own runPostureChecks() and asserted against lib.js on the
   identical fixture. index.js's copies are hand-ported by the
   codebase's stated convention ("if you change one, change the
   other"), and each of these four has a boundary that is easy to port
   wrongly: a field that must not be read as a boolean, a denominator
   that must exclude silent devices, a timestamp that must count as
   never, and an admin who must override a percentage. */
describe('runPostureChecks() — device-encryption, device-jailbroken, dormant-accounts, mfa-registration', () => {
  const NOW_ISO = (days) => new Date(Date.now() - days * 86400000).toISOString();

  function graphWith({ devices = [], users = [], regRows = [], usersError = null, regError = null } = {}) {
    return fakeGraph([
      [/^\/identity\/conditionalAccess\/policies$/, () => ({ value: [] })],
      // The leaver check's /users read and the dormant check's are
      // separate calls on purpose; the dormant one is the only one
      // selecting signInActivity, so route on that.
      [/^\/users\?\$select=id,displayName,userPrincipalName,accountEnabled,userType,createdDateTime,signInActivity/, () => {
        if (usersError) throw usersError;
        return { value: users };
      }],
      [/^\/users\?\$select=id,displayName,userPrincipalName,accountEnabled/, () => ({ value: [] })],
      [/^\/directoryRoles\?\$select/, () => ({ value: [] })],
      [/^\/directoryRoles\(roleTemplateId=/, () => ({ value: [] })],
      [/^\/roleManagement\/directory\/roleAssignmentScheduleInstances/, () => ({ value: [] })],
      [/^\/roleManagement\/directory\/roleEligibilityScheduleInstances/, () => ({ value: [] })],
      [/^\/users\?\$filter=userType/, () => ({ value: [] })],
      [/^\/identityProtection\/riskyUsers/, () => ({ value: [] })],
      [/^\/deviceManagement\/managedDevices/, () => ({ value: devices })],
      [/^\/deviceManagement\/deviceCompliancePolicies/, () => ({ value: [] })],
      [/^\/deviceManagement\/deviceConfigurations/, () => ({ value: [] })],
      [/^\/oauth2PermissionGrants/, () => ({ value: [] })],
      [/^\/identityGovernance\/accessReviews\/definitions/, () => ({ value: [] })],
      [/^\/security\/secureScores/, () => ({ value: [] })],
      [/^\/security\/incidents/, () => ({ value: [] })],
      [/^\/security\/subjectRightsRequests/, () => ({ value: [] })],
      [/^\/identityGovernance\/lifecycleWorkflows\/workflows/, () => ({ value: [] })],
      [/^\/auditLogs\/signIns/, () => ({ value: [] })],
      [/^\/auditLogs\/directoryAudits/, () => ({ value: [] })],
      [/^\/reports\/authenticationMethods\/userRegistrationDetails/, () => {
        if (regError) throw regError;
        return { value: regRows };
      }]
    ]);
  }

  const run = async (opts) => {
    const { g, gAll } = graphWith(opts);
    return (await monitor.runPostureChecks(g, gAll, NO_OP_SETTINGS)).results;
  };

  const dev = (name, props) => ({ deviceName: name, operatingSystem: 'Windows', complianceState: 'compliant', lastSyncDateTime: NOW_ISO(1), ...props });

  test('a fully encrypted fleet passes on both sides', async () => {
    const devices = [dev('a', { isEncrypted: true }), dev('b', { isEncrypted: true })];
    assert.equal((await run({ devices }))['device-encryption'], 'pass');
    assert.equal(CheckpointLib.deviceEncryptionResult(devices, 100, 95).result, 'pass');
  });

  test('an unencrypted device fails on both sides', async () => {
    const devices = [dev('a', { isEncrypted: true }), dev('b', { isEncrypted: false })];
    assert.equal((await run({ devices }))['device-encryption'], 'fail');
    assert.equal(CheckpointLib.deviceEncryptionResult(devices, 100, 95).result, 'fail');
  });

  test('devices silent on isEncrypted leave the denominator, not the numerator', async () => {
    // The port that counts a silent device as unencrypted turns this
    // into a fail. Both sides must read it as pass.
    const devices = [dev('a', { isEncrypted: true }), dev('b', {}), dev('c', {})];
    assert.equal((await run({ devices }))['device-encryption'], 'pass');
    assert.equal(CheckpointLib.deviceEncryptionResult(devices, 100, 95).result, 'pass');
  });

  test('a fleet reporting no encryption state at all is manual on both sides', async () => {
    const devices = [dev('a', {}), dev('b', {})];
    assert.equal((await run({ devices }))['device-encryption'], 'manual');
    assert.equal(CheckpointLib.deviceEncryptionResult(devices, 100, 95).result, 'manual');
  });

  test('jailBroken is parsed as a string, not a truthy value', async () => {
    // "False" is a truthy JavaScript string. A port using `if
    // (d.jailBroken)` scores an entirely clean fleet as compromised.
    const clean = [dev('p1', { operatingSystem: 'iOS', jailBroken: 'False' })];
    assert.equal((await run({ devices: clean }))['device-jailbroken'], 'pass');
    assert.equal(CheckpointLib.jailbrokenDeviceResult(clean).result, 'pass');
    const rooted = [dev('p2', { operatingSystem: 'Android', jailBroken: 'True' })];
    assert.equal((await run({ devices: rooted }))['device-jailbroken'], 'fail');
    assert.equal(CheckpointLib.jailbrokenDeviceResult(rooted).result, 'fail');
  });

  test('a Windows-only fleet is manual for jailbreak on both sides', async () => {
    const devices = [dev('w1', { isEncrypted: true })];
    assert.equal((await run({ devices }))['device-jailbroken'], 'manual');
    assert.equal(CheckpointLib.jailbrokenDeviceResult(devices).result, 'manual');
  });

  test('an active directory passes dormant-accounts on both sides', async () => {
    const users = [{ accountEnabled: true, userPrincipalName: 'a@x.test', signInActivity: { lastSignInDateTime: NOW_ISO(3) } }];
    assert.equal((await run({ users }))['dormant-accounts'], 'pass');
    assert.equal(CheckpointLib.dormantAccountResult(users, 90, 5, Date.now()).result, 'pass');
  });

  test('dormant accounts grade review then fail as the count crosses the threshold', async () => {
    const few = Array.from({ length: 3 }, (_, i) => ({ accountEnabled: true, userPrincipalName: 'u' + i + '@x.test', signInActivity: { lastSignInDateTime: NOW_ISO(400) } }));
    assert.equal((await run({ users: few }))['dormant-accounts'], 'review');
    assert.equal(CheckpointLib.dormantAccountResult(few, 90, 5, Date.now()).result, 'review');
    const many = Array.from({ length: 12 }, (_, i) => ({ accountEnabled: true, userPrincipalName: 'u' + i + '@x.test', signInActivity: { lastSignInDateTime: NOW_ISO(400) } }));
    assert.equal((await run({ users: many }))['dormant-accounts'], 'fail');
    assert.equal(CheckpointLib.dormantAccountResult(many, 90, 5, Date.now()).result, 'fail');
  });

  test('non-interactive sign-in counts as activity on both sides', async () => {
    // A service account signing in non-interactively is in use;
    // grading it dormant would bury the real findings.
    const users = [{ accountEnabled: true, userPrincipalName: 'svc@x.test', signInActivity: { lastNonInteractiveSignInDateTime: NOW_ISO(2) } }];
    assert.equal((await run({ users }))['dormant-accounts'], 'pass');
    assert.equal(CheckpointLib.dormantAccountResult(users, 90, 5, Date.now()).result, 'pass');
  });

  test('a 403 on sign-in activity is manual, not review', async () => {
    // Sign-in activity needs Entra ID P1. A free-tier tenant must not
    // lose half a point nightly for a question it could never answer.
    const err = new Error('Graph 403'); err.status = 403;
    assert.equal((await run({ usersError: err }))['dormant-accounts'], 'manual');
  });

  test('an admin without MFA fails outright on both sides, whatever the percentage', async () => {
    const regRows = Array.from({ length: 99 }, (_, i) => ({ userPrincipalName: 'u' + i + '@x.test', isMfaCapable: true }));
    regRows.push({ userPrincipalName: 'ga@x.test', isMfaCapable: false, isAdmin: true });
    assert.equal((await run({ regRows }))['mfa-registration'], 'fail');
    assert.equal(CheckpointLib.mfaRegistrationResult(regRows, 95).result, 'fail');
  });

  test('full MFA capability passes, a small gap reviews, on both sides', async () => {
    const full = [{ userPrincipalName: 'a@x.test', isMfaCapable: true }];
    assert.equal((await run({ regRows: full }))['mfa-registration'], 'pass');
    assert.equal(CheckpointLib.mfaRegistrationResult(full, 95).result, 'pass');
    const near = Array.from({ length: 100 }, (_, i) => ({ userPrincipalName: 'u' + i + '@x.test', isMfaCapable: i >= 3 }));
    assert.equal((await run({ regRows: near }))['mfa-registration'], 'review');
    assert.equal(CheckpointLib.mfaRegistrationResult(near, 95).result, 'review');
  });

  test('an empty registration report is manual on both sides', async () => {
    assert.equal((await run({ regRows: [] }))['mfa-registration'], 'manual');
    assert.equal(CheckpointLib.mfaRegistrationResult([], 95).result, 'manual');
  });

  test('a 403 on the registration report is manual, not review', async () => {
    const err = new Error('Graph 403'); err.status = 403;
    assert.equal((await run({ regError: err }))['mfa-registration'], 'manual');
  });
});
