'use client';

import { useTranslations } from 'next-intl';
import { lazy, Suspense, type ComponentProps } from 'react';

const EditorDocument = lazy(async () => {
  const { Editor: Document } = await import('./editor');
  return { default: Document };
});

export function Editor(props: ComponentProps<typeof EditorDocument>) {
  const t = useTranslations('common');

  return (
    <Suspense
      fallback={
        <p role="status" className="text-muted-foreground p-6">
          {t('loading')}
        </p>
      }
    >
      <EditorDocument {...props} />
    </Suspense>
  );
}
