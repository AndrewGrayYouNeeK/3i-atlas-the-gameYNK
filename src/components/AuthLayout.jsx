import React from "react";

export default function AuthLayout({ title, subtitle, footer, children }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 4.5rem)' }}>
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <img
            src="/logo.webp"
            alt="3I/ATLAS™"
            className="w-16 h-16 mx-auto mb-4 rounded-full object-cover"
            style={{ mixBlendMode: 'screen', filter: 'drop-shadow(0 0 18px rgba(140,80,255,0.6))' }}
          />
          <div className="font-orbitron text-sm font-bold tracking-[0.16em] text-foreground/90 mb-2">3I/ATLAS™</div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">{title}</h1>
          {subtitle && <p className="text-muted-foreground mt-2">{subtitle}</p>}
        </div>
        <div className="bg-card rounded-2xl shadow-sm border border-border p-8">
          {children}
        </div>
        {footer && (
          <p className="text-center text-sm text-muted-foreground mt-6">{footer}</p>
        )}
      </div>
    </div>
  );
}
