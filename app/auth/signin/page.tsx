"use client"

import { useState } from 'react'
import { signIn, getSession } from 'next-auth/react'
import {
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowRight,
  Terminal,
  Lock,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { getDefaultDashboardUrl } from '@/lib/rbac-utils'
import { ThemeToggle } from '@/components/theme-toggle'

export default function SignInPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setErrorMessage(null)

    try {
      const result = await signIn('credentials', { email, password, redirect: false })
      if (result?.error) {
        const msg = 'Access Denied: Invalid credentials or account locked.'
        setErrorMessage(msg)
        toast.error('Authentication rejected')
        setIsLoading(false)
        return
      }

      // Poll session
      let session = null
      for (let attempt = 0; attempt < 3; attempt++) {
        await new Promise(r => setTimeout(r, 400))
        session = await getSession()
        if (session) break
      }

      if (session) {
        toast.success('Session Authenticated')
        const rawUser = session.user as any
        const role = rawUser?.roleName || rawUser?.role?.name || (session as any)?.roleName || 'SUPER_ADMIN'
        const callbackUrl = new URLSearchParams(window.location.search).get('callbackUrl')
        const targetUrl = callbackUrl || getDefaultDashboardUrl(role) || '/admin/dashboard'
        window.location.href = targetUrl
      } else {
        const callbackUrl = new URLSearchParams(window.location.search).get('callbackUrl')
        window.location.href = callbackUrl || '/admin/dashboard'
      }
    } catch {
      setErrorMessage('Authentication pipeline timeout. Check cluster network.')
      toast.error('System error')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen w-full bg-background dark:bg-[#090A0C] text-foreground dark:text-zinc-100 font-sans selection:bg-primary/15 selection:text-foreground flex flex-col lg:grid lg:grid-cols-2 transition-colors duration-200">
      
      {/* LEFT COLUMN: Brand Overview */}
      <div className="relative flex flex-col justify-between p-8 sm:p-12 lg:p-16 border-b lg:border-b-0 lg:border-r border-border dark:border-[#1C2025] bg-slate-50/80 dark:bg-[#090A0C] overflow-hidden">
        {/* Subtle Accent Glows */}
        <div className="absolute top-0 left-0 w-96 h-96 bg-blue-500/[0.04] dark:bg-blue-500/[0.03] rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-violet-500/[0.04] dark:bg-violet-500/[0.03] rounded-full blur-3xl pointer-events-none" />

        {/* Top Brand Header */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary dark:bg-[#181A1D] border border-border dark:border-[#2B3037] flex items-center justify-center text-primary-foreground dark:text-white font-mono font-bold text-xs shadow-sm">
              SH
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-foreground dark:text-white tracking-wider">SMARTHOTEL</span>
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-600 dark:text-violet-400 border border-violet-500/30 uppercase tracking-wider">
                SPACE
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-[11px] font-mono">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
              <span>Cluster 01 Online</span>
            </div>
            <ThemeToggle />
          </div>
        </div>

        {/* Middle: Brand Pitch */}
        <div className="relative z-10 my-12 space-y-6 max-w-xl">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-card dark:bg-[#121417] border border-border dark:border-[#1E2227] text-muted-foreground dark:text-zinc-400 text-xs font-mono shadow-sm">
              <Terminal className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>v2.8.0 Enterprise Orchestrator</span>
            </div>
            
            <h1 className="text-4xl sm:text-5xl font-display font-extrabold text-foreground dark:text-white tracking-tight leading-[1.08]">
              Stealth Industrial <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-indigo-600 to-slate-900 dark:from-blue-400 dark:via-indigo-300 dark:to-white">
                Hospitality Engine.
              </span>
            </h1>

            <p className="text-sm text-muted-foreground dark:text-zinc-400 leading-relaxed max-w-lg">
              Enterprise control deck for multi-property hospitality governance, real-time inventory operations, and mission-critical folio tracking.
            </p>
          </div>
        </div>

        {/* Bottom Metadata */}
        <div className="relative z-10 flex items-center justify-between pt-6 border-t border-border dark:border-[#1C2025] text-[11px] text-muted-foreground dark:text-zinc-500 font-mono">
          <span>SmartHotel Architecture</span>
          <span>Zero-Latency Command Deck</span>
        </div>
      </div>

      {/* RIGHT COLUMN: Authentication Console */}
      <div className="relative flex items-center justify-center p-8 sm:p-12 lg:p-16 bg-background dark:bg-[#090A0C]">
        <div className="w-full max-w-sm space-y-6">
          
          {/* Header */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-muted-foreground dark:text-zinc-400" />
              <h2 className="text-xl font-bold text-foreground dark:text-white tracking-tight">
                Console Authorization
              </h2>
            </div>
            <p className="text-xs text-muted-foreground dark:text-zinc-400 font-mono">
              Enter verified credentials to initiate operator session.
            </p>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div role="alert" className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 text-xs font-mono flex items-start gap-2.5 animate-fade-in">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 dark:bg-rose-400 mt-1 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Form */}
          <form action="javascript:void(0)" onSubmit={handleSubmit} className="space-y-4">
            
            {/* Email Field */}
            <div className="space-y-1.5">
              <label 
                htmlFor="email"
                className="block text-[11px] font-semibold text-foreground/80 dark:text-zinc-300 uppercase tracking-wider font-mono"
              >
                Operator Identity / Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operator@hotel.xonitspace.com"
                className="w-full h-10 px-3.5 rounded-lg bg-card dark:bg-[#181A1D] border border-input dark:border-[#2B3037] text-xs text-foreground dark:text-white placeholder:text-muted-foreground dark:placeholder-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:border-primary dark:focus:border-zinc-400 transition-colors font-mono"
              />
            </div>

            {/* Password Field */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label 
                  htmlFor="password"
                  className="block text-[11px] font-semibold text-foreground/80 dark:text-zinc-300 uppercase tracking-wider font-mono"
                >
                  Secret Key / Password
                </label>
                <span className="text-[10px] text-muted-foreground dark:text-zinc-500 font-mono">
                  AES Verified
                </span>
              </div>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full h-10 pl-3.5 pr-10 rounded-lg bg-card dark:bg-[#181A1D] border border-input dark:border-[#2B3037] text-xs text-foreground dark:text-white placeholder:text-muted-foreground dark:placeholder-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:border-primary dark:focus:border-zinc-400 transition-colors font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground dark:text-zinc-500 hover:text-foreground dark:hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {/* Remember & Security Flag */}
            <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground dark:text-zinc-400 pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input 
                  type="checkbox" 
                  defaultChecked
                  className="rounded bg-card dark:bg-[#181A1D] border-input dark:border-[#2B3037] text-primary focus:ring-0" 
                />
                <span>Preserve session ticket</span>
              </label>
              <span className="text-muted-foreground dark:text-zinc-500">Tier-1 Auth</span>
            </div>

            {/* Primary Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-10 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs transition-all shadow-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {isLoading ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                    <span>Authorizing Session...</span>
                  </>
                ) : (
                  <>
                    <span>Initialize Session</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Security Notice */}
          <div className="pt-6 border-t border-border dark:border-[#1C2025] space-y-3">
            <div className="flex items-center justify-center gap-2 text-[10px] font-mono text-muted-foreground dark:text-zinc-500">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Zero-Trust Architecture • Hardware-Protected Session</span>
            </div>
            
            <p className="text-[10px] text-muted-foreground/80 dark:text-zinc-500 font-mono text-center leading-normal">
              Internal system access is actively monitored and cryptographically audited. Unauthorized access attempts are quarantined.
            </p>
          </div>

        </div>
      </div>

    </div>
  )
}