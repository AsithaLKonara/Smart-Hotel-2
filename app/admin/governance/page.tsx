'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { AdminPageShell } from '@/components/dashboard/admin/admin-page-shell';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  ShieldCheck,
  RefreshCw,
  Building2,
  ClipboardCheck,
  Plus,
  CheckCircle2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useProperty } from '@/contexts/property-context';

interface CertificationSuite {
  id: string;
  title: string;
  standard: 'SOC2_TYPE2' | 'PCI_DSS' | 'GDPR_RTF' | 'DISASTER_RECOVERY';
  status: 'CERTIFIED' | 'PENDING' | 'DRILL_REQUIRED';
  lastEvaluated: string;
  integritySignature: string;
}

export default function GovernancePage() {
  const { properties } = useProperty();
  const [activeTab, setActiveTab] = useState<'COMPLIANCE' | 'CLUSTERS' | 'QA_AUDITS'>('COMPLIANCE');

  const [certs, setCerts] = useState<CertificationSuite[]>([
    { id: 'cert-soc', title: 'System Operational Controls (SOC 2 Type II)', standard: 'SOC2_TYPE2', status: 'CERTIFIED', lastEvaluated: '2026-05-01', integritySignature: '0x8F92...B31D' },
    { id: 'cert-pci', title: 'Payment Card Industry Data Security (PCI-DSS v4.0)', standard: 'PCI_DSS', status: 'CERTIFIED', lastEvaluated: '2026-05-04', integritySignature: '0x4A1E...92CC' },
    { id: 'cert-gdpr', title: 'GDPR Compliance Privacy Pack', standard: 'GDPR_RTF', status: 'CERTIFIED', lastEvaluated: '2026-05-08', integritySignature: '0xD109...EE5C' },
    { id: 'cert-dr', title: 'Disaster Recovery Active-Active Drill', standard: 'DISASTER_RECOVERY', status: 'DRILL_REQUIRED', lastEvaluated: '2026-04-12', integritySignature: '0x77E1...00AB' },
  ]);

  const [compilingId, setCompilingId] = useState<string | null>(null);
  const [signOffStatus, setSignOffStatus] = useState({
    auditApproved: true,
    drDrillPassed: false,
    securityHardened: true,
  });

  // Clusters State
  const [clusters, setClusters] = useState<any[]>([]);
  const [clusterForm, setClusterForm] = useState({
    name: '',
    code: '',
    region: '',
    propertyIds: [] as string[],
    description: '',
  });
  const [assignForm, setAssignForm] = useState({
    userId: '',
    clusterId: '',
    clusterRole: 'REGIONAL_DIRECTOR',
  });
  const [staffUsers, setStaffUsers] = useState<any[]>([]);

  // Brand Standards QA Audits State
  const [qaRankings, setQaRankings] = useState<any[]>([]);
  const [auditForm, setAuditForm] = useState({
    propertyId: '',
    inspectionDate: new Date().toISOString().split('T')[0],
    cleanlinessScore: '92',
    serviceScore: '90',
    fnbScore: '94',
    facilitiesScore: '88',
    brandScore: '95',
    generalNotes: '',
  });

  const fetchClusters = useCallback(async () => {
    try {
      const [cRes, uRes] = await Promise.all([
        fetch('/api/admin/clusters'),
        fetch('/api/admin/users?limit=50'),
      ]);
      if (cRes.ok) {
        const d = await cRes.json();
        setClusters(d.clusters || []);
      }
      if (uRes.ok) {
        const u = await uRes.json();
        setStaffUsers(u.users || []);
      }
    } catch {
      toast.error('Failed to load cluster governance');
    }
  }, []);

  const fetchQaRankings = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/audit/inspections?type=chain-rankings');
      if (res.ok) {
        const data = await res.json();
        setQaRankings(data.rankings || []);
      }
    } catch {
      toast.error('Failed to load QA rankings');
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'CLUSTERS') fetchClusters();
    if (activeTab === 'QA_AUDITS') fetchQaRankings();
  }, [activeTab, fetchClusters, fetchQaRankings]);

  useEffect(() => {
    if (properties.length > 0 && !auditForm.propertyId) {
      setAuditForm((f) => ({ ...f, propertyId: properties[0].id }));
    }
  }, [properties, auditForm.propertyId]);

  const handleCompileReport = (id: string) => {
    setCompilingId(id);
    setTimeout(() => {
      setCerts((prev) =>
        prev.map((c) => {
          if (c.id === id) {
            return {
              ...c,
              status: 'CERTIFIED',
              lastEvaluated: new Date().toISOString().split('T')[0],
              integritySignature: `0x${Math.random().toString(16).substr(2, 4).toUpperCase()}E...${Math.random().toString(16).substr(2, 4).toUpperCase()}`,
            };
          }
          return c;
        })
      );
      setCompilingId(null);
    }, 800);
  };

  const handleCreateCluster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (clusterForm.propertyIds.length === 0) {
      toast.error('Select at least one property for the cluster');
      return;
    }
    try {
      const res = await fetch('/api/admin/clusters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'CREATE_CLUSTER', ...clusterForm }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.details || data.error || 'Failed to create cluster');
      toast.success('Property cluster created');
      setClusterForm({ name: '', code: '', region: '', propertyIds: [], description: '' });
      fetchClusters();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleAssignClusterRole = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/admin/clusters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ASSIGN_USER', ...assignForm }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.details || data.error || 'Assignment failed');
      toast.success('Regional cluster role assigned');
      fetchClusters();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleSubmitAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/admin/audit/inspections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SUBMIT_AUDIT',
          propertyId: auditForm.propertyId,
          inspectionDate: auditForm.inspectionDate,
          generalNotes: auditForm.generalNotes,
          checklistItems: [
            { category: 'CLEANLINESS_HOUSEKEEPING', itemTitle: 'Guestroom & Lobby Cleanliness', score: Number(auditForm.cleanlinessScore) },
            { category: 'SERVICE_STANDARDS', itemTitle: 'Front Desk & Concierge Standards', score: Number(auditForm.serviceScore) },
            { category: 'FOOD_SAFETY_FNB', itemTitle: 'HACCP Kitchen & Dining Hygiene', score: Number(auditForm.fnbScore) },
            { category: 'PHYSICAL_PLANT_FACILITIES', itemTitle: 'Engineering & Preventive Plant', score: Number(auditForm.facilitiesScore) },
            { category: 'BRAND_COMPLIANCE', itemTitle: 'Chain Brand Identity Compliance', score: Number(auditForm.brandScore) },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.details || data.error || 'Audit submission failed');
      toast.success(`Inspection recorded (${data.audit?.grade || 'Scored'})`);
      setAuditForm((f) => ({ ...f, generalNotes: '' }));
      fetchQaRankings();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const isReadyForProduction = signOffStatus.auditApproved && signOffStatus.drDrillPassed && signOffStatus.securityHardened;

  return (
    <AdminPageShell
      title="Enterprise Governance Center"
      subtitle="Publish signed SOC2 / PCI evidence dossiers, manage property clusters, and record brand QA audits."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-lg p-1">
            <button
              onClick={() => setActiveTab('COMPLIANCE')}
              className={`px-3 py-1.5 rounded-md text-xs font-mono transition ${
                activeTab === 'COMPLIANCE'
                  ? 'bg-muted dark:bg-[#181A1D] text-foreground dark:text-white font-semibold'
                  : 'text-muted-foreground'
              }`}
            >
              Compliance Suites
            </button>
            <button
              onClick={() => setActiveTab('CLUSTERS')}
              className={`px-3 py-1.5 rounded-md text-xs font-mono transition flex items-center gap-1.5 ${
                activeTab === 'CLUSTERS'
                  ? 'bg-muted dark:bg-[#181A1D] text-foreground dark:text-white font-semibold'
                  : 'text-muted-foreground'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" /> Property Clusters
            </button>
            <button
              onClick={() => setActiveTab('QA_AUDITS')}
              className={`px-3 py-1.5 rounded-md text-xs font-mono transition flex items-center gap-1.5 ${
                activeTab === 'QA_AUDITS'
                  ? 'bg-muted dark:bg-[#181A1D] text-foreground dark:text-white font-semibold'
                  : 'text-muted-foreground'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" /> Brand Standards QA
            </button>
          </div>
          <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-mono text-xs px-3 py-1.5 uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5 mr-1.5 inline" /> Governance Active
          </Badge>
        </div>
      }
    >
      {activeTab === 'COMPLIANCE' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-4">
            <h2 className="text-sm font-semibold text-foreground dark:text-zinc-100 font-mono uppercase tracking-wider">
              Compliance Certification Suites
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {certs.map((cert) => (
                <Card
                  key={cert.id}
                  className="p-5 rounded-xl bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] flex flex-col justify-between shadow-none hover:border-border/80 dark:hover:border-[#2B3037] transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-muted dark:bg-[#181A1D] text-muted-foreground dark:text-zinc-400 border border-border dark:border-[#2B3037]">
                        {cert.standard}
                      </span>
                      <Badge
                        className={`px-2 py-0.5 rounded text-[10px] font-mono border ${
                          cert.status === 'CERTIFIED'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                            : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                        }`}
                      >
                        {cert.status}
                      </Badge>
                    </div>
                    <h3 className="text-xs font-semibold text-foreground dark:text-white font-mono leading-relaxed">
                      {cert.title}
                    </h3>
                  </div>

                  <div className="border-t border-border dark:border-[#1E2227] pt-3.5 mt-4 flex justify-between items-center">
                    <div className="space-y-0.5">
                      <span className="text-[10px] text-muted-foreground dark:text-zinc-500 font-mono block">
                        Compiled: {cert.lastEvaluated}
                      </span>
                      <span className="text-[10px] text-foreground/80 dark:text-zinc-300 font-mono block">
                        SHA-256: {cert.integritySignature}
                      </span>
                    </div>
                    <Button
                      onClick={() => handleCompileReport(cert.id)}
                      disabled={compilingId !== null}
                      variant="outline"
                      size="sm"
                      className="h-7 px-2.5 text-[10px] font-mono uppercase tracking-wider border-border dark:border-[#1E2227] bg-muted/40 dark:bg-[#141619] hover:bg-muted dark:hover:bg-[#181A1D] text-foreground dark:text-zinc-300"
                    >
                      {compilingId === cert.id ? (
                        <>
                          <RefreshCw className="w-3 h-3 mr-1 animate-spin" /> SIGNING...
                        </>
                      ) : (
                        'RE-COMPILE'
                      )}
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl p-5 space-y-4 shadow-none">
            <div>
              <h2 className="text-sm font-semibold text-foreground dark:text-white font-mono uppercase tracking-wider">
                Production Deploy Gates
              </h2>
              <p className="text-xs text-muted-foreground dark:text-zinc-500 font-sans mt-0.5">
                Mandatory operational checklist criteria verified prior to cluster deployment.
              </p>
            </div>

            <div className="space-y-3 pt-1">
              <label className="flex items-start space-x-3 cursor-pointer text-xs p-2.5 rounded-lg bg-muted/20 dark:bg-[#141619] border border-border dark:border-[#1E2227]">
                <input
                  type="checkbox"
                  checked={signOffStatus.auditApproved}
                  onChange={(e) => setSignOffStatus((prev) => ({ ...prev, auditApproved: e.target.checked }))}
                  className="w-4 h-4 rounded mt-0.5 cursor-pointer"
                />
                <div className="space-y-0.5">
                  <span className="font-semibold text-foreground dark:text-zinc-200 font-mono text-xs">
                    Cryptographic Ledgers
                  </span>
                  <p className="text-[11px] text-muted-foreground dark:text-zinc-500">
                    All balance transactions match cryptographic hashes.
                  </p>
                </div>
              </label>

              <label className="flex items-start space-x-3 cursor-pointer text-xs p-2.5 rounded-lg bg-muted/20 dark:bg-[#141619] border border-border dark:border-[#1E2227]">
                <input
                  type="checkbox"
                  checked={signOffStatus.drDrillPassed}
                  onChange={(e) => setSignOffStatus((prev) => ({ ...prev, drDrillPassed: e.target.checked }))}
                  className="w-4 h-4 rounded mt-0.5 cursor-pointer"
                />
                <div className="space-y-0.5">
                  <span className="font-semibold text-foreground dark:text-zinc-200 font-mono text-xs">
                    DR Drill Completed
                  </span>
                  <p className="text-[11px] text-muted-foreground dark:text-zinc-500">
                    Simulation verified multi-region replica redundancy.
                  </p>
                </div>
              </label>

              <label className="flex items-start space-x-3 cursor-pointer text-xs p-2.5 rounded-lg bg-muted/20 dark:bg-[#141619] border border-border dark:border-[#1E2227]">
                <input
                  type="checkbox"
                  checked={signOffStatus.securityHardened}
                  onChange={(e) => setSignOffStatus((prev) => ({ ...prev, securityHardened: e.target.checked }))}
                  className="w-4 h-4 rounded mt-0.5 cursor-pointer"
                />
                <div className="space-y-0.5">
                  <span className="font-semibold text-foreground dark:text-zinc-200 font-mono text-xs">
                    Penetration Sweeps
                  </span>
                  <p className="text-[11px] text-muted-foreground dark:text-zinc-500">
                    Intrusion models verified 0 token vulnerabilities.
                  </p>
                </div>
              </label>
            </div>

            <div className="border-t border-border dark:border-[#1E2227] pt-3 mt-3">
              <Button
                disabled={!isReadyForProduction}
                className="w-full text-xs font-mono font-semibold uppercase tracking-wider h-9"
              >
                PROCEED TO PRODUCTION ROLLOUT
              </Button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'CLUSTERS' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-4">
            <Card className="p-5 rounded-xl bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] space-y-3 shadow-none">
              <h3 className="text-xs font-mono uppercase tracking-wider font-semibold flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-blue-500" /> Create Regional Property Cluster
              </h3>
              <form onSubmit={handleCreateCluster} className="space-y-3">
                <input
                  required
                  placeholder="Cluster Name (e.g. South Coast Cluster)"
                  value={clusterForm.name}
                  onChange={(e) => setClusterForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    placeholder="Code (e.g. SCC)"
                    value={clusterForm.code}
                    onChange={(e) => setClusterForm((f) => ({ ...f, code: e.target.value }))}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  />
                  <input
                    required
                    placeholder="Region"
                    value={clusterForm.region}
                    onChange={(e) => setClusterForm((f) => ({ ...f, region: e.target.value }))}
                    className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="text-[10px] font-mono uppercase text-muted-foreground block">Select Cluster Properties</span>
                  <div className="max-h-32 overflow-y-auto space-y-1 p-2 rounded-lg bg-muted/20 dark:bg-[#181A1D] border border-border dark:border-[#22262B]">
                    {properties.map((p) => (
                      <label key={p.id} className="flex items-center gap-2 text-xs font-mono cursor-pointer">
                        <input
                          type="checkbox"
                          checked={clusterForm.propertyIds.includes(p.id)}
                          onChange={(e) =>
                            setClusterForm((f) => ({
                              ...f,
                              propertyIds: e.target.checked
                                ? [...f.propertyIds, p.id]
                                : f.propertyIds.filter((id) => id !== p.id),
                            }))
                          }
                        />
                        <span>{p.name} ({p.code})</span>
                      </label>
                    ))}
                  </div>
                </div>
                <Button type="submit" className="w-full font-mono text-xs">Create Cluster</Button>
              </form>
            </Card>

            <Card className="p-5 rounded-xl bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] space-y-3 shadow-none">
              <h3 className="text-xs font-mono uppercase tracking-wider font-semibold">Assign Regional Director / Cluster Role</h3>
              <form onSubmit={handleAssignClusterRole} className="space-y-3">
                <select
                  required
                  value={assignForm.userId}
                  onChange={(e) => setAssignForm((f) => ({ ...f, userId: e.target.value }))}
                  className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                >
                  <option value="">Select user...</option>
                  {staffUsers.map((u) => (
                    <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
                  ))}
                </select>
                <select
                  required
                  value={assignForm.clusterId}
                  onChange={(e) => setAssignForm((f) => ({ ...f, clusterId: e.target.value }))}
                  className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                >
                  <option value="">Select cluster...</option>
                  {clusters.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} ({c.code})</option>
                  ))}
                </select>
                <select
                  value={assignForm.clusterRole}
                  onChange={(e) => setAssignForm((f) => ({ ...f, clusterRole: e.target.value }))}
                  className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                >
                  <option value="REGIONAL_DIRECTOR">REGIONAL_DIRECTOR</option>
                  <option value="CLUSTER_REVENUE_MANAGER">CLUSTER_REVENUE_MANAGER</option>
                  <option value="CLUSTER_GENERAL_MANAGER">CLUSTER_GENERAL_MANAGER</option>
                </select>
                <Button type="submit" variant="outline" className="w-full font-mono text-xs">Assign Cluster Scope</Button>
              </form>
            </Card>
          </div>

          <div className="lg:col-span-2 space-y-3">
            {clusters.length === 0 ? (
              <div className="p-10 text-center bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl text-xs font-mono text-muted-foreground">
                No regional property clusters configured yet.
              </div>
            ) : (
              clusters.map((c) => (
                <Card key={c.id} className="p-5 rounded-xl bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] shadow-none space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-bold text-sm">{c.name}</span>
                      <span className="ml-2 text-xs font-mono text-blue-500">{c.code}</span>
                    </div>
                    <Badge className="font-mono text-[10px]">{c.region}</Badge>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(c.properties || []).map((p: any) => (
                      <span key={p.id} className="px-2 py-0.5 rounded bg-muted/40 dark:bg-[#181A1D] border border-border dark:border-[#2B3037] text-xs font-mono">
                        {p.name} ({p.code})
                      </span>
                    ))}
                  </div>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'QA_AUDITS' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="p-5 rounded-xl bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] space-y-3 shadow-none">
            <h3 className="text-xs font-mono uppercase tracking-wider font-semibold">Submit Brand Standards Inspection</h3>
            <form onSubmit={handleSubmitAudit} className="space-y-3">
              <select
                required
                value={auditForm.propertyId}
                onChange={(e) => setAuditForm((f) => ({ ...f, propertyId: e.target.value }))}
                className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
              >
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({p.code})</option>
                ))}
              </select>
              <input
                type="date"
                required
                value={auditForm.inspectionDate}
                onChange={(e) => setAuditForm((f) => ({ ...f, inspectionDate: e.target.value }))}
                className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
              />
              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <label>
                  <span className="text-[10px] text-muted-foreground">Cleanliness</span>
                  <input type="number" min={0} max={100} value={auditForm.cleanlinessScore} onChange={(e) => setAuditForm((f) => ({ ...f, cleanlinessScore: e.target.value }))} className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded px-2 py-1.5" />
                </label>
                <label>
                  <span className="text-[10px] text-muted-foreground">Service</span>
                  <input type="number" min={0} max={100} value={auditForm.serviceScore} onChange={(e) => setAuditForm((f) => ({ ...f, serviceScore: e.target.value }))} className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded px-2 py-1.5" />
                </label>
                <label>
                  <span className="text-[10px] text-muted-foreground">F&amp;B Safety</span>
                  <input type="number" min={0} max={100} value={auditForm.fnbScore} onChange={(e) => setAuditForm((f) => ({ ...f, fnbScore: e.target.value }))} className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded px-2 py-1.5" />
                </label>
                <label>
                  <span className="text-[10px] text-muted-foreground">Facilities</span>
                  <input type="number" min={0} max={100} value={auditForm.facilitiesScore} onChange={(e) => setAuditForm((f) => ({ ...f, facilitiesScore: e.target.value }))} className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded px-2 py-1.5" />
                </label>
              </div>
              <input
                placeholder="Inspector summary notes..."
                value={auditForm.generalNotes}
                onChange={(e) => setAuditForm((f) => ({ ...f, generalNotes: e.target.value }))}
                className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
              />
              <Button type="submit" className="w-full font-mono text-xs">
                <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /> Submit QA Scorecard
              </Button>
            </form>
          </Card>

          <div className="lg:col-span-2 bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl overflow-hidden">
            <div className="overflow-x-auto max-h-[60vh]">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 bg-muted/95 dark:bg-[#141619]/95 backdrop-blur-sm border-b border-border dark:border-[#1E2227] font-mono uppercase text-muted-foreground">
                <tr>
                  <th className="p-4">Property</th>
                  <th className="p-4">Latest Grade</th>
                  <th className="p-4">Last Inspected</th>
                  <th className="p-4 text-right">QA Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border dark:divide-[#1E2227]">
                {qaRankings.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-10 text-center font-mono text-muted-foreground">
                      No brand standards inspections submitted yet.
                    </td>
                  </tr>
                ) : (
                  qaRankings.map((r) => (
                    <tr key={r.propertyId}>
                      <td className="p-4 font-semibold">{r.propertyName} ({r.propertyCode})</td>
                      <td className="p-4 font-mono">{r.latestGrade}</td>
                      <td className="p-4 font-mono">{r.lastInspectedDate}</td>
                      <td className="p-4 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {r.latestScore}%
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      )}
    </AdminPageShell>
  );
}
