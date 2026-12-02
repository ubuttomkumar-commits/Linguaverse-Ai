import React, { useState } from 'react';
import { Check, Lock, Minus, ShieldCheck, Users } from 'lucide-react';
import type { AdminPermission, AdminRole, UILanguage } from '../../types/domain';
import { ADMIN_ROLE_LABELS, ROLE_PERMISSION_MATRIX } from '../../domain/adminGovernanceEngine';

interface AdminRbacMatrixTabProps {
  lang: UILanguage;
  currentRole: AdminRole;
  onOpenUsersTab?: () => void;
}

const ORDERED_ROLES: AdminRole[] = [
  'super_admin',
  'admin',
  'content_manager',
  'learning_manager',
  'ai_ops',
  'moderator',
  'support_agent',
  'finance_manager',
  'compliance_auditor',
  'learner',
];

const ORDERED_PERMISSIONS: Array<{ id: AdminPermission; label: string; fullTitle: string }> = [
  { id: 'admin:access', label: 'Portal', fullTitle: 'Admin Portal Access' },
  { id: 'overview:read', label: 'Overview', fullTitle: 'Executive Overview' },
  { id: 'users:manage', label: 'Users', fullTitle: 'User Management' },
  { id: 'curriculum:write', label: 'Courses', fullTitle: 'Curriculum Publishing' },
  { id: 'games:manage', label: 'Games', fullTitle: 'Learning Games Management' },
  { id: 'pipeline:manage', label: 'Pipeline', fullTitle: 'Content Intelligence Pipeline' },
  { id: 'ai_ops:read', label: 'AI Ops', fullTitle: 'AI Telemetry & Cost' },
  { id: 'mistakes:review', label: 'Moderation', fullTitle: 'Moderation & Mistake Queue' },
  { id: 'finance:read', label: 'Finance', fullTitle: 'Billing & Finance' },
  { id: 'compliance:audit', label: 'Compliance', fullTitle: 'Compliance Audit' },
  { id: 'audit:read', label: 'Logs', fullTitle: 'Security & Audit Logs' },
  { id: 'rbac:manage', label: 'RBAC', fullTitle: 'Role & Permission Write' },
];

export function AdminRbacMatrixTab({
  lang,
  currentRole,
  onOpenUsersTab,
}: AdminRbacMatrixTabProps) {
  const [roleFilter, setRoleFilter] = useState<'all' | 'staff'>('all');

  const visibleRoles =
    roleFilter === 'staff' ? ORDERED_ROLES.filter((r) => r !== 'learner') : ORDERED_ROLES;

  return (
    <div className="space-y-6" data-testid="admin-rbac-matrix-tab">
      <div className="rounded-2xl border border-slate-700/60 bg-[#0B132B]/85 p-5 backdrop-blur-md">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-emerald-300">
              <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <span>
                {lang === 'bn' ? '১০-রোল ন্যূনতম-অনুমতি RBAC ম্যাট্রিক্স' : '10-Role Least-Privilege RBAC Matrix'}
              </span>
            </div>
            <h2 className="mt-1 text-base font-bold text-white">
              {lang === 'bn'
                ? 'রোল ও পারমিশন গভর্ন্যান্স'
                : 'Role & Permission Management'}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {lang === 'bn'
                ? 'প্রতিটি অ্যাডমিন এন্ডপয়েন্ট সার্ভার-সাইডে রোল যাচাই করে। কেউ নিজের রোল উন্নীত বা নিজের অ্যাকাউন্ট স্থগিত করতে পারবে না।'
                : 'Every Express and Cloudflare Worker admin endpoint enforces role permissions server-side. Self-role escalation and self-suspension are cryptographically blocked.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-800 bg-[#070C1D] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setRoleFilter('all')}
                className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                  roleFilter === 'all' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {lang === 'bn' ? 'সব ১০ রোল' : 'All 10 Roles'}
              </button>
              <button
                type="button"
                onClick={() => setRoleFilter('staff')}
                className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                  roleFilter === 'staff' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {lang === 'bn' ? 'অ্যাডমিন স্টাফ (৯)' : 'Admin Staff (9)'}
              </button>
            </div>
            {onOpenUsersTab && (
              <button
                type="button"
                onClick={onOpenUsersTab}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'bn' ? 'রোল বরাদ্দ করুন' : 'Assign User Roles'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Permission Matrix Table */}
        <div className="mt-5 overflow-x-auto rounded-xl border border-slate-800 bg-[#070C1D]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                <th className="sticky left-0 z-10 bg-[#0A1128] px-3.5 py-2.5 font-semibold text-slate-200">
                  {lang === 'bn' ? 'রোল' : 'Role'}
                </th>
                {ORDERED_PERMISSIONS.map((perm) => (
                  <th
                    key={perm.id}
                    title={perm.fullTitle}
                    className="whitespace-nowrap px-1.5 py-2.5 text-center text-[10px] font-medium"
                  >
                    {perm.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {visibleRoles.map((role) => {
                const perms = ROLE_PERMISSION_MATRIX[role] ?? [];
                const isActiveSessionRole = role === currentRole;
                return (
                  <tr
                    key={role}
                    className={isActiveSessionRole ? 'bg-sky-950/25' : 'hover:bg-slate-900/50'}
                  >
                    <td className="sticky left-0 z-10 whitespace-nowrap bg-[#0A1128]/95 px-3 py-2">
                      <div className="font-semibold text-white">
                        {lang === 'bn' ? ADMIN_ROLE_LABELS[role].bn : ADMIN_ROLE_LABELS[role].en}
                        {isActiveSessionRole && (
                          <span className="ml-1.5 font-mono text-[10px] text-sky-400">(You)</span>
                        )}
                      </div>
                      <div className="font-mono text-[10px] text-slate-500">{role}</div>
                    </td>
                    {ORDERED_PERMISSIONS.map((perm) => {
                      const allowed = perms.includes(perm.id);
                      return (
                        <td key={perm.id} className="px-1.5 py-2 text-center">
                          {allowed ? (
                            <span
                              className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-400"
                              aria-label="Allowed"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                          ) : (
                            <span
                              className="inline-flex h-5 w-5 items-center justify-center text-slate-600"
                              aria-label="Denied"
                            >
                              <Minus className="h-3 w-3" aria-hidden="true" />
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Security Enforcement Note */}
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-slate-800 bg-[#070C1D] px-4 py-3 text-xs text-slate-300">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
          <p>
            {lang === 'bn'
              ? 'সার্ভার-সাইড এনফোর্সমেন্ট: কেবল super_admin রোল super_admin পদবী প্রদান করতে পারে। প্রতিটি রোল পরিবর্তন admin_audit_logs টেবিলে correlationId সহ স্থায়ীভাবে লগ হয়।'
              : 'Server-Side Enforcement: Only a super_admin may grant or revoke super_admin privileges. All 10 roles persist across D1 (users + user_extended_roles) and every change emits an immutable admin_audit_logs record.'}
          </p>
        </div>
      </div>
    </div>
  );
}
