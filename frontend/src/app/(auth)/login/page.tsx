'use client';

import React, { Suspense } from 'react';
import { AuthStudio } from '@/components/AuthStudio';

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f4f7fc] flex items-center justify-center text-xs text-[#60728f]">
          Loading authentication portal...
        </div>
      }
    >
      <AuthStudio initialRole="admin" />
    </Suspense>
  );
}
