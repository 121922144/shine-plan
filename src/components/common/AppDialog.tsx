'use client'
import { forwardRef, type ComponentPropsWithoutRef } from 'react'

/** Shared responsive native dialog. Feature classes retain their own theme. */
export const AppDialog = forwardRef<HTMLDialogElement, ComponentPropsWithoutRef<'dialog'>>(
  function AppDialog({ className = '', ...props }, ref) {
    return <dialog {...props} ref={ref} className={['app-responsive-dialog', className].filter(Boolean).join(' ')} />
  }
)
