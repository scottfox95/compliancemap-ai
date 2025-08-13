'use client';

import { useState } from 'react';
import SimpleFrameworkSelector from '@/components/simple-framework-selector';

export default function TestFrameworksPage() {
  const [selectedFrameworks, setSelectedFrameworks] = useState<string[]>([]);

  const handleFrameworkToggle = (frameworkId: string) => {
    setSelectedFrameworks(prev => 
      prev.includes(frameworkId)
        ? prev.filter(id => id !== frameworkId)
        : [...prev, frameworkId]
    );
  };

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-6">Test Framework Selector</h1>
      <SimpleFrameworkSelector 
        selectedFrameworks={selectedFrameworks}
        onFrameworkToggle={handleFrameworkToggle}
        showDetails={true}
      />
      
      <div className="mt-6 p-4 bg-gray-100 rounded">
        <h3 className="font-semibold">Debug Info:</h3>
        <p>Selected: {JSON.stringify(selectedFrameworks)}</p>
      </div>
    </div>
  );
}