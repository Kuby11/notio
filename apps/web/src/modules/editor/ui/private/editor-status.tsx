interface EditorStatusProps {
  children: React.ReactNode;
  tone?: 'muted' | 'error';
}

/**
 * Private editor status: document loading and load failure.
 * Used only inside the editor module.
 */
export function EditorStatus({ children, tone = 'muted' }: EditorStatusProps) {
  const className = tone === 'error' ? 'text-destructive' : 'text-muted-foreground';

  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`text-sm ${className}`}>
      {children}
    </p>
  );
}
