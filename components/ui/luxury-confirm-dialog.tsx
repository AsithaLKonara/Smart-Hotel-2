"use client"

import React, { useState, useEffect, createContext, useContext, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { AlertTriangle, AlertCircle, CheckCircle, Info, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

export interface ConfirmDialogOptions {
  title: string
  description?: string
  message?: string
  confirmText?: string
  cancelText?: string
  variant?: 'danger' | 'warning' | 'primary' | 'success'
  isDestructive?: boolean
  requireConfirmText?: string
}

export type LuxuryConfirmFn = ((options: ConfirmDialogOptions) => Promise<boolean>) & {
  confirm: (options: ConfirmDialogOptions) => Promise<boolean>
}

const LuxuryConfirmContext = createContext<LuxuryConfirmFn | null>(null)

export function LuxuryConfirmProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const [typedConfirm, setTypedConfirm] = useState('')
  const [options, setOptions] = useState<ConfirmDialogOptions>({
    title: '',
    description: '',
    confirmText: 'Confirm',
    cancelText: 'Cancel',
    variant: 'danger'
  })
  const [resolver, setResolver] = useState<((val: boolean) => void) | null>(null)

  const confirm = useCallback((opts: ConfirmDialogOptions): Promise<boolean> => {
    const desc = opts.description || opts.message || ''
    const variant = opts.variant || (opts.isDestructive ? 'danger' : 'primary')
    setTypedConfirm('')
    setOptions({
      title: opts.title,
      description: desc,
      confirmText: opts.confirmText || 'Confirm',
      cancelText: opts.cancelText || 'Cancel',
      variant,
      requireConfirmText: opts.requireConfirmText,
    })
    setIsOpen(true)

    return new Promise<boolean>((resolve) => {
      setResolver(() => resolve)
    })
  }, [])

  const callable = confirm as LuxuryConfirmFn
  callable.confirm = confirm

  const handleConfirm = () => {
    if (options.requireConfirmText && typedConfirm.trim() !== options.requireConfirmText) {
      return
    }
    setIsOpen(false)
    if (resolver) resolver(true)
  }

  const handleCancel = useCallback(() => {
    setIsOpen(false)
    if (resolver) resolver(false)
  }, [resolver])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, handleCancel])

  const isConfirmBlocked =
    Boolean(options.requireConfirmText) && typedConfirm.trim() !== options.requireConfirmText

  const getVariantIcon = () => {
    switch (options.variant) {
      case 'danger':
        return <AlertTriangle className="w-6 h-6 text-rose-500 dark:text-rose-400" />
      case 'warning':
        return <AlertCircle className="w-6 h-6 text-amber-500 dark:text-amber-400" />
      case 'success':
        return <CheckCircle className="w-6 h-6 text-emerald-500 dark:text-emerald-400" />
      default:
        return <Info className="w-6 h-6 text-primary" />
    }
  }

  const getConfirmButtonClasses = () => {
    switch (options.variant) {
      case 'danger':
        return 'bg-rose-600 hover:bg-rose-500 text-white shadow-sm'
      case 'warning':
        return 'bg-amber-600 hover:bg-amber-500 text-white shadow-sm'
      case 'success':
        return 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm'
      default:
        return 'bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm'
    }
  }

  return (
    <LuxuryConfirmContext.Provider value={callable}>
      {children}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleCancel}
              className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            />

            {/* Modal Window */}
            <motion.div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirm-dialog-title"
              aria-describedby="confirm-dialog-desc"
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="relative w-full max-w-md bg-card text-card-foreground dark:bg-[#121417] border border-border dark:border-[#2B3037] rounded-2xl p-6 shadow-2xl space-y-5 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start gap-4">
                <div className={`p-3 rounded-xl shrink-0 ${
                  options.variant === 'danger' ? 'bg-rose-500/10 border border-rose-500/20' :
                  options.variant === 'warning' ? 'bg-amber-500/10 border border-amber-500/20' :
                  options.variant === 'success' ? 'bg-emerald-500/10 border border-emerald-500/20' :
                  'bg-primary/10 border border-primary/20'
                }`}>
                  {getVariantIcon()}
                </div>

                <div className="space-y-1.5 flex-1 pr-6">
                  <h3 id="confirm-dialog-title" className="text-lg font-bold text-foreground dark:text-white tracking-tight">
                    {options.title}
                  </h3>
                  <p id="confirm-dialog-desc" className="text-sm text-muted-foreground dark:text-zinc-300 leading-relaxed">
                    {options.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCancel}
                  className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors p-1 rounded-lg hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label="Close confirmation dialog"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {options.requireConfirmText && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-mono text-muted-foreground">
                    Type <span className="font-bold text-foreground dark:text-white">{options.requireConfirmText}</span> to confirm:
                  </label>
                  <input
                    autoFocus
                    type="text"
                    value={typedConfirm}
                    onChange={(e) => setTypedConfirm(e.target.value)}
                    placeholder={options.requireConfirmText}
                    className="w-full h-9 px-3 rounded-lg bg-background dark:bg-[#181A1D] border border-input dark:border-[#2B3037] text-xs font-mono text-foreground dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCancel}
                  className="border-border dark:border-[#2B3037] text-foreground dark:text-zinc-200 hover:bg-muted h-10 px-5 rounded-xl text-xs uppercase tracking-wider font-bold"
                >
                  {options.cancelText}
                </Button>
                <Button
                  type="button"
                  disabled={isConfirmBlocked}
                  onClick={handleConfirm}
                  className={`h-10 px-6 rounded-xl text-xs uppercase tracking-wider font-bold border-none transition-all disabled:opacity-50 ${getConfirmButtonClasses()}`}
                >
                  {options.confirmText}
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </LuxuryConfirmContext.Provider>
  )
}

export function useLuxuryConfirm(): LuxuryConfirmFn {
  const context = useContext(LuxuryConfirmContext)
  if (!context) {
    // Graceful fallback if invoked outside provider
    const fallback = (async (opts: ConfirmDialogOptions) => {
      if (typeof window !== 'undefined') {
        return window.confirm(`${opts.title}\n\n${opts.description || opts.message || ''}`)
      }
      return false
    }) as LuxuryConfirmFn
    fallback.confirm = fallback
    return fallback
  }
  return context
}
