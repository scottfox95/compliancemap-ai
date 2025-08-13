'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Circle } from 'lucide-react';

interface DatabaseFramework {
  id: string;
  name: string;
  description?: string;
  total_controls: number;
}

interface SimpleFrameworkSelectorProps {
  selectedFrameworks: string[];
  onFrameworkToggle: (frameworkId: string) => void;
  showDetails?: boolean;
}

export default function SimpleFrameworkSelector({
  selectedFrameworks,
  onFrameworkToggle,
  showDetails = true
}: SimpleFrameworkSelectorProps) {
  const [frameworks, setFrameworks] = useState<DatabaseFramework[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadFrameworks() {
      try {
        console.log('Loading frameworks from API...');
        const response = await fetch('/api/frameworks');
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: Failed to load frameworks`);
        }
        const data = await response.json();
        console.log('API response:', data);
        const frameworkList = data.data || data.frameworks || [];
        console.log('Parsed frameworks:', frameworkList.length, frameworkList);
        setFrameworks(frameworkList);
      } catch (err) {
        console.error('Framework loading error:', err);
        setError(err instanceof Error ? err.message : 'Failed to load frameworks');
      } finally {
        setLoading(false);
      }
    }

    loadFrameworks();
  }, []);

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Loading Frameworks...</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-red-600">Error Loading Frameworks</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600">{error}</p>
        </CardContent>
      </Card>
    );
  }

  console.log('SimpleFrameworkSelector render:', { frameworks: frameworks.length, selectedFrameworks, loading, error });
  
  return (
    <Card>
      <CardHeader>
        <CardTitle>Select Security Frameworks</CardTitle>
      </CardHeader>
      <CardContent>
        {frameworks.length === 0 ? (
          <div className="text-center py-4">
            <p className="text-gray-500">No frameworks available</p>
          </div>
        ) : (
          <div className="space-y-3">
              {frameworks.map(framework => {
                const isSelected = selectedFrameworks.includes(framework.id);
                
                return (
                  <div key={framework.id} className="flex items-center space-x-3">
                    <Button
                      variant="ghost"
                      onClick={() => onFrameworkToggle(framework.id)}
                      className="flex items-center space-x-2 h-auto p-3 justify-start text-left w-full"
                    >
                      {isSelected ? (
                        <CheckCircle2 className="h-5 w-5 text-green-600" />
                      ) : (
                        <Circle className="h-5 w-5 text-gray-400" />
                      )}
                      <div className="flex-1">
                        <div className="font-medium">{framework.name}</div>
                        {showDetails && (
                          <div className="text-sm text-gray-500">
                            {framework.description || 'Compliance framework'} • {framework.total_controls} controls
                          </div>
                        )}
                      </div>
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        
        {selectedFrameworks.length > 0 && (
          <div className="mt-4 pt-4 border-t">
            <div className="text-sm text-gray-600">
              Selected: {selectedFrameworks.length} framework{selectedFrameworks.length === 1 ? '' : 's'}
            </div>
            <div className="text-xs text-gray-500 mt-1">
              Total controls: {frameworks
                .filter(f => selectedFrameworks.includes(f.id))
                .reduce((total, f) => total + f.total_controls, 0)
              }
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}