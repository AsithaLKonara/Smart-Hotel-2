"use client"

import React, { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { AdminPageShell } from '@/components/dashboard/admin/admin-page-shell'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  Globe2,
  ArrowRightLeft,
  Percent,
  CreditCard,
  Moon,
  Receipt,
  RefreshCw,
  DollarSign,
  CheckCircle2,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useProperty } from '@/contexts/property-context'
import { PremiumSpinner } from '@/components/ui/premium-spinner'

export default function AccountingHubPage() {
  const { properties } = useProperty()
  const [activeTab, setActiveTab] = useState<'CONSOLIDATED' | 'INTER_COMPANY' | 'FRANCHISE'>('CONSOLIDATED')

  // Consolidated P&L + FX State
  const [hqCurrency, setHqCurrency] = useState('USD')
  const [startDate, setStartDate] = useState('2026-01-01')
  const [endDate, setEndDate] = useState('2026-12-31')
  const [plReport, setPlReport] = useState<any | null>(null)
  const [fxRates, setFxRates] = useState<Record<string, number>>({})
  const [fxCurrency, setFxCurrency] = useState('EUR')
  const [fxValue, setFxValue] = useState('0.92')
  const [loadingPl, setLoadingPl] = useState(true)

  // Inter-Company State
  const [propAId, setPropAId] = useState('')
  const [propBId, setPropBId] = useState('')
  const [icStatement, setIcStatement] = useState<any | null>(null)
  const [loadingIc, setLoadingIc] = useState(false)
  const [crossCharge, setCrossCharge] = useState({
    amount: '100',
    category: 'F_AND_B',
    referenceId: '',
    description: '',
  })
  const [settleAmount, setSettleAmount] = useState('100')

  // Franchise Fees State
  const [billingMonth, setBillingMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [franchiseReport, setFranchiseReport] = useState<any | null>(null)
  const [loadingFranchise, setLoadingFranchise] = useState(false)

  useEffect(() => {
    if (properties.length >= 2 && !propAId && !propBId) {
      setPropAId(properties[0].id)
      setPropBId(properties[1].id)
    }
  }, [properties, propAId, propBId])

  const fetchConsolidated = useCallback(async () => {
    setLoadingPl(true)
    try {
      const [plRes, fxRes] = await Promise.all([
        fetch(`/api/admin/accounting/consolidated-pl?startDate=${startDate}&endDate=${endDate}&hqCurrency=${hqCurrency}`),
        fetch('/api/admin/accounting/fx-rates'),
      ])
      if (plRes.ok) {
        const data = await plRes.json()
        setPlReport(data.report || null)
      }
      if (fxRes.ok) {
        const fxData = await fxRes.json()
        setFxRates(fxData.fxRates || {})
      }
    } catch {
      toast.error('Failed to load consolidated financials')
    } finally {
      setLoadingPl(false)
    }
  }, [startDate, endDate, hqCurrency])

  const fetchInterCompany = useCallback(async () => {
    setLoadingIc(true)
    try {
      const q = new URLSearchParams()
      if (propAId && propBId) {
        q.set('propertyAId', propAId)
        q.set('propertyBId', propBId)
      }
      const res = await fetch(`/api/admin/accounting/inter-company?${q.toString()}`)
      const data = await res.json()
      if (res.ok) {
        setIcStatement(data.statement || null)
      } else {
        setIcStatement(null)
      }
    } catch {
      setIcStatement(null)
    } finally {
      setLoadingIc(false)
    }
  }, [propAId, propBId])

  const fetchFranchiseFees = useCallback(async () => {
    setLoadingFranchise(true)
    try {
      const res = await fetch(`/api/admin/accounting/franchise-fees?billingMonth=${encodeURIComponent(billingMonth)}`)
      const data = await res.json()
      if (res.ok) setFranchiseReport(data.report || null)
    } catch {
      toast.error('Failed to calculate franchise fees')
    } finally {
      setLoadingFranchise(false)
    }
  }, [billingMonth])

  useEffect(() => {
    if (activeTab === 'CONSOLIDATED') fetchConsolidated()
    if (activeTab === 'INTER_COMPANY') fetchInterCompany()
    if (activeTab === 'FRANCHISE') fetchFranchiseFees()
  }, [activeTab, fetchConsolidated, fetchInterCompany, fetchFranchiseFees])

  const handleUpdateFx = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await fetch('/api/admin/accounting/fx-rates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currency: fxCurrency, rateToUsd: Number(fxValue) }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'FX update failed')
      setFxRates(data.allRates || {})
      toast.success(`FX rate ${fxCurrency}/USD updated`)
      fetchConsolidated()
    } catch (err: any) {
      toast.error(err.message || 'FX update failed')
    }
  }

  const handleRecordCrossCharge = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!propAId || !propBId) return
    try {
      const res = await fetch('/api/admin/accounting/inter-company', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          debtorPropertyId: propAId,
          creditorPropertyId: propBId,
          amount: Number(crossCharge.amount),
          category: crossCharge.category,
          referenceId: crossCharge.referenceId || `IC-${Date.now()}`,
          description: crossCharge.description || `Inter-company ${crossCharge.category} charge`,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || data.error || 'Cross-charge failed')
      toast.success('4-legged inter-company transaction posted')
      setCrossCharge({ amount: '100', category: 'F_AND_B', referenceId: '', description: '' })
      fetchInterCompany()
    } catch (err: any) {
      toast.error(err.message || 'Cross-charge failed')
    }
  }

  const handleSettleBalance = async () => {
    if (!propAId || !propBId) return
    try {
      const res = await fetch('/api/admin/accounting/inter-company', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SETTLE',
          payingPropertyId: propAId,
          receivingPropertyId: propBId,
          settleAmount: Number(settleAmount),
          settlementReference: `SETTLE-${Date.now()}`,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || data.error || 'Settlement failed')
      toast.success('Inter-company balance settled')
      fetchInterCompany()
    } catch (err: any) {
      toast.error(err.message || 'Settlement failed')
    }
  }

  const handleAssessFranchiseFee = async (propertyId: string) => {
    try {
      const res = await fetch('/api/admin/accounting/franchise-fees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ billingMonth, propertyId }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || data.error || 'Assessment failed')
      toast.success('Franchise & management fee posted to property ledger')
      fetchFranchiseFees()
    } catch (err: any) {
      toast.error(err.message || 'Fee assessment failed')
    }
  }

  return (
    <AdminPageShell
      title="Financial Consolidation & Accounting"
      subtitle="Multi-currency HQ P&L consolidation, inter-company clearing ledgers, and chain franchise fees."
      onRefresh={() => {
        if (activeTab === 'CONSOLIDATED') fetchConsolidated()
        else if (activeTab === 'INTER_COMPANY') fetchInterCompany()
        else fetchFranchiseFees()
      }}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/accounting/folios"
            className="px-3 py-1.5 rounded-lg bg-card dark:bg-[#121417] border border-border dark:border-[#2B3037] text-xs font-mono flex items-center gap-1.5 hover:bg-muted"
          >
            <CreditCard className="w-3.5 h-3.5" /> Folios
          </Link>
          <Link
            href="/admin/accounting/night-audit"
            className="px-3 py-1.5 rounded-lg bg-card dark:bg-[#121417] border border-border dark:border-[#2B3037] text-xs font-mono flex items-center gap-1.5 hover:bg-muted"
          >
            <Moon className="w-3.5 h-3.5" /> Night Audit
          </Link>
          <Link
            href="/admin/accounting/payments"
            className="px-3 py-1.5 rounded-lg bg-card dark:bg-[#121417] border border-border dark:border-[#2B3037] text-xs font-mono flex items-center gap-1.5 hover:bg-muted"
          >
            <Receipt className="w-3.5 h-3.5" /> Payments
          </Link>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl w-fit">
          <button
            onClick={() => setActiveTab('CONSOLIDATED')}
            className={`px-3.5 py-2 rounded-lg text-xs font-mono flex items-center gap-1.5 transition ${
              activeTab === 'CONSOLIDATED'
                ? 'bg-muted dark:bg-[#181A1D] text-foreground dark:text-white font-semibold'
                : 'text-muted-foreground'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" /> Consolidated P&amp;L &amp; FX
          </button>
          <button
            onClick={() => setActiveTab('INTER_COMPANY')}
            className={`px-3.5 py-2 rounded-lg text-xs font-mono flex items-center gap-1.5 transition ${
              activeTab === 'INTER_COMPANY'
                ? 'bg-muted dark:bg-[#181A1D] text-foreground dark:text-white font-semibold'
                : 'text-muted-foreground'
            }`}
          >
            <ArrowRightLeft className="w-3.5 h-3.5" /> Inter-Company Clearing
          </button>
          <button
            onClick={() => setActiveTab('FRANCHISE')}
            className={`px-3.5 py-2 rounded-lg text-xs font-mono flex items-center gap-1.5 transition ${
              activeTab === 'FRANCHISE'
                ? 'bg-muted dark:bg-[#181A1D] text-foreground dark:text-white font-semibold'
                : 'text-muted-foreground'
            }`}
          >
            <Percent className="w-3.5 h-3.5" /> Franchise &amp; Royalties
          </button>
        </div>

        {activeTab === 'CONSOLIDATED' && (
          <div className="space-y-6">
            <div className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl p-4 flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[10px] font-mono uppercase text-muted-foreground mb-1">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-muted-foreground mb-1">End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-muted-foreground mb-1">HQ Currency</label>
                <select
                  value={hqCurrency}
                  onChange={(e) => setHqCurrency(e.target.value)}
                  className="bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-1.5 text-xs font-mono"
                >
                  {['USD', 'EUR', 'GBP', 'LKR', 'AED', 'SGD', 'JPY'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <Button size="sm" onClick={fetchConsolidated} className="font-mono text-xs">
                <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Consolidate
              </Button>
            </div>

            {loadingPl ? (
              <div className="py-12 flex justify-center"><PremiumSpinner /></div>
            ) : plReport ? (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 font-mono">
                  <Card className="bg-card dark:bg-[#121417] border-border dark:border-[#1E2227]">
                    <CardContent className="p-4">
                      <span className="text-[10px] uppercase text-muted-foreground block">Group Revenue ({plReport.hqReportingCurrency})</span>
                      <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                        {Number(plReport.consolidatedMetrics?.totalGroupRevenue || 0).toLocaleString()}
                      </span>
                    </CardContent>
                  </Card>
                  <Card className="bg-card dark:bg-[#121417] border-border dark:border-[#1E2227]">
                    <CardContent className="p-4">
                      <span className="text-[10px] uppercase text-muted-foreground block">Portfolio Occupancy</span>
                      <span className="text-xl font-bold">{plReport.consolidatedMetrics?.portfolioOccupancyRate || 0}%</span>
                    </CardContent>
                  </Card>
                  <Card className="bg-card dark:bg-[#121417] border-border dark:border-[#1E2227]">
                    <CardContent className="p-4">
                      <span className="text-[10px] uppercase text-muted-foreground block">Portfolio ADR</span>
                      <span className="text-xl font-bold">{plReport.consolidatedMetrics?.portfolioAdr || 0}</span>
                    </CardContent>
                  </Card>
                  <Card className="bg-card dark:bg-[#121417] border-border dark:border-[#1E2227]">
                    <CardContent className="p-4">
                      <span className="text-[10px] uppercase text-muted-foreground block">Portfolio RevPAR</span>
                      <span className="text-xl font-bold">{plReport.consolidatedMetrics?.portfolioRevPar || 0}</span>
                    </CardContent>
                  </Card>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl overflow-hidden">
                    <div className="overflow-x-auto max-h-[60vh]">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 z-10 bg-muted/95 dark:bg-[#141619]/95 backdrop-blur-sm border-b border-border dark:border-[#1E2227] font-mono uppercase text-muted-foreground">
                        <tr>
                          <th className="p-3.5">Property</th>
                          <th className="p-3.5">Local CCY</th>
                          <th className="p-3.5 text-right">HQ Revenue ({plReport.hqReportingCurrency})</th>
                          <th className="p-3.5 text-right">Occ %</th>
                          <th className="p-3.5 text-right">Share</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border dark:divide-[#1E2227]">
                        {(plReport.propertyBreakdowns || []).map((p: any) => (
                          <tr key={p.propertyId}>
                            <td className="p-3.5 font-semibold">{p.propertyName} ({p.propertyCode})</td>
                            <td className="p-3.5 font-mono">{p.localCurrency}</td>
                            <td className="p-3.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                              {Number(p.hqRevenue?.totalRevenue || 0).toLocaleString()}
                            </td>
                            <td className="p-3.5 text-right font-mono">{p.metrics?.occupancyRate || 0}%</td>
                            <td className="p-3.5 text-right font-mono">{p.metrics?.contributionPercentage || 0}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    </div>
                  </div>

                  <Card className="bg-card dark:bg-[#121417] border-border dark:border-[#1E2227]">
                    <CardContent className="p-4 space-y-3">
                      <h3 className="text-xs font-mono uppercase font-semibold flex items-center gap-1.5">
                        <DollarSign className="w-3.5 h-3.5 text-blue-500" /> Daily Corporate FX Rates (vs USD)
                      </h3>
                      <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                        {Object.entries(fxRates).map(([cur, rate]) => (
                          <div key={cur} className="p-2 rounded bg-muted/30 dark:bg-[#181A1D] flex justify-between">
                            <span>{cur}</span>
                            <span className="font-bold">{rate}</span>
                          </div>
                        ))}
                      </div>
                      <form onSubmit={handleUpdateFx} className="pt-2 border-t border-border dark:border-[#1E2227] flex gap-2">
                        <select
                          value={fxCurrency}
                          onChange={(e) => setFxCurrency(e.target.value)}
                          className="bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-2 py-1.5 text-xs font-mono"
                        >
                          {['EUR', 'GBP', 'LKR', 'AED', 'SGD', 'JPY'].map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                        <input
                          type="number"
                          step="0.01"
                          value={fxValue}
                          onChange={(e) => setFxValue(e.target.value)}
                          className="flex-1 bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-2 py-1.5 text-xs font-mono"
                        />
                        <Button type="submit" size="sm" className="font-mono text-xs">Update</Button>
                      </form>
                    </CardContent>
                  </Card>
                </div>
              </>
            ) : null}
          </div>
        )}

        {activeTab === 'INTER_COMPANY' && (
          <div className="space-y-6">
            <div className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl p-4 flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[10px] font-mono uppercase text-muted-foreground mb-1">Property A (Debtor)</label>
                <select
                  value={propAId}
                  onChange={(e) => setPropAId(e.target.value)}
                  className="bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-1.5 text-xs font-mono"
                >
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.code})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-muted-foreground mb-1">Property B (Creditor)</label>
                <select
                  value={propBId}
                  onChange={(e) => setPropBId(e.target.value)}
                  className="bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-1.5 text-xs font-mono"
                >
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.code})</option>
                  ))}
                </select>
              </div>
              <Button size="sm" onClick={fetchInterCompany} disabled={loadingIc} className="font-mono text-xs">
                Load Bilateral Statement
              </Button>
            </div>

            {icStatement && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="lg:col-span-2 bg-card dark:bg-[#121417] border-border dark:border-[#1E2227]">
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-center justify-between border-b border-border dark:border-[#1E2227] pb-3">
                      <div>
                        <h3 className="text-sm font-bold font-mono">
                          {icStatement.propertyA?.code} ↔ {icStatement.propertyB?.code} Bilateral Clearing
                        </h3>
                        <p className="text-xs text-muted-foreground font-mono">{icStatement.settlementStatus}</p>
                      </div>
                      <span className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">
                        Net: ${Number(icStatement.netClearingBalance || 0).toFixed(2)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                      <div className="p-3 rounded-lg bg-muted/30 dark:bg-[#181A1D]">
                        <span className="text-muted-foreground block">Due From {icStatement.propertyB?.code}</span>
                        <span className="text-base font-bold">${Number(icStatement.propertyADueFromB || 0).toFixed(2)}</span>
                      </div>
                      <div className="p-3 rounded-lg bg-muted/30 dark:bg-[#181A1D]">
                        <span className="text-muted-foreground block">Due To {icStatement.propertyB?.code}</span>
                        <span className="text-base font-bold">${Number(icStatement.propertyADueToB || 0).toFixed(2)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2">
                      <input
                        type="number"
                        value={settleAmount}
                        onChange={(e) => setSettleAmount(e.target.value)}
                        className="w-36 bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-1.5 text-xs font-mono"
                      />
                      <Button size="sm" variant="outline" onClick={handleSettleBalance} className="font-mono text-xs">
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /> Settle Balance
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-card dark:bg-[#121417] border-border dark:border-[#1E2227]">
                  <CardContent className="p-5 space-y-3">
                    <h3 className="text-xs font-mono uppercase font-semibold">Post Inter-Company Cross-Charge</h3>
                    <form onSubmit={handleRecordCrossCharge} className="space-y-3">
                      <select
                        value={crossCharge.category}
                        onChange={(e) => setCrossCharge((c) => ({ ...c, category: e.target.value }))}
                        className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                      >
                        <option value="F_AND_B">F_AND_B</option>
                        <option value="SPA">SPA</option>
                        <option value="TRANSPORT">TRANSPORT</option>
                        <option value="LINEN_AMENITIES">LINEN_AMENITIES</option>
                        <option value="GUEST_RELOCATION">GUEST_RELOCATION</option>
                      </select>
                      <input
                        type="number"
                        required
                        placeholder="Amount ($)"
                        value={crossCharge.amount}
                        onChange={(e) => setCrossCharge((c) => ({ ...c, amount: e.target.value }))}
                        className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                      />
                      <input
                        placeholder="Reference (Folio / Order ID)"
                        value={crossCharge.referenceId}
                        onChange={(e) => setCrossCharge((c) => ({ ...c, referenceId: e.target.value }))}
                        className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                      />
                      <input
                        placeholder="Description"
                        value={crossCharge.description}
                        onChange={(e) => setCrossCharge((c) => ({ ...c, description: e.target.value }))}
                        className="w-full bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-2 text-xs font-mono"
                      />
                      <Button type="submit" className="w-full font-mono text-xs">Post 4-Legged Entry</Button>
                    </form>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        )}

        {activeTab === 'FRANCHISE' && (
          <div className="space-y-4">
            <div className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl p-4 flex items-center gap-3">
              <input
                type="month"
                value={billingMonth}
                onChange={(e) => setBillingMonth(e.target.value)}
                className="bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] rounded-lg px-3 py-1.5 text-xs font-mono"
              />
              <Button size="sm" onClick={fetchFranchiseFees} disabled={loadingFranchise} className="font-mono text-xs">
                Calculate Monthly Royalties
              </Button>
            </div>

            {franchiseReport && (
              <div className="bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] rounded-xl overflow-hidden">
                <div className="overflow-x-auto max-h-[60vh]">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-muted/95 dark:bg-[#141619]/95 backdrop-blur-sm border-b border-border dark:border-[#1E2227] font-mono uppercase text-muted-foreground">
                    <tr>
                      <th className="p-3.5">Property</th>
                      <th className="p-3.5 text-right">Gross Revenue</th>
                      <th className="p-3.5 text-right">Royalty (3%)</th>
                      <th className="p-3.5 text-right">Marketing (2%)</th>
                      <th className="p-3.5 text-right">Total Fee Due</th>
                      <th className="p-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border dark:divide-[#1E2227]">
                    {(franchiseReport.propertyAssessments || []).map((pa: any) => (
                      <tr key={pa.propertyId}>
                        <td className="p-3.5 font-semibold">{pa.propertyName} ({pa.propertyCode})</td>
                        <td className="p-3.5 text-right font-mono">${Number(pa.grossRevenue || 0).toFixed(2)}</td>
                        <td className="p-3.5 text-right font-mono">${Number(pa.fees?.royaltyFee || 0).toFixed(2)}</td>
                        <td className="p-3.5 text-right font-mono">${Number(pa.fees?.marketingFee || 0).toFixed(2)}</td>
                        <td className="p-3.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          ${Number(pa.fees?.totalFeeDue || 0).toFixed(2)}
                        </td>
                        <td className="p-3.5 text-right">
                          <Button size="sm" variant="outline" onClick={() => handleAssessFranchiseFee(pa.propertyId)} className="font-mono text-xs h-7">
                            Commit Fee
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AdminPageShell>
  )
}
