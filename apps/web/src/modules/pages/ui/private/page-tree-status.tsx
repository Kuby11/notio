interface PageTreeStatusProps {
  children: React.ReactNode;
  tone?: 'muted' | 'error';
}

/**
 * Private status of the page tree: loading, error, empty.
 * Used only within the pages module.
 */
export function PageTreeStatus({ children, tone = 'muted' }: PageTreeStatusProps) {
  const className = tone === 'error' ? 'text-destructive' : 'text-muted-foreground';

  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`px-2 py-1 text-xs ${className}`}>
      {children}
    </p>
  );
}
