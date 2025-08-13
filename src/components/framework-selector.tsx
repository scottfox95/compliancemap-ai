'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { 
  Shield, 
  BookOpen, 
  Building, 
  Heart,
  Landmark,
  Target,
  Info,
  CheckCircle2,
  Circle
} from 'lucide-react';
import { DatabaseFramework, FrameworkInfo } from '@/lib/types';

interface FrameworkSelectorProps {
  selectedFrameworks: string[];
  onFrameworkToggle: (frameworkId: string) => void;
  showDetails?: boolean;
  mode?: 'selection' | 'comparison' | 'analysis';
  onModeChange?: (mode: string) => void;
}

// Framework information with icons and characteristics
const FRAMEWORK_INFO: Record<string, FrameworkInfo & { icon: React.ComponentType<any>; color: string }> = {
  cisv8: {
    id: 'cisv8',
    name: 'CIS Controls v8',
    description: 'Essential cyber hygiene practices for all organizations',
    totalControls: 18,
    totalSafeguards: 153,
    difficulty: 'Beginner',
    focus: 'Operational Security',
    icon: Shield,
    color: 'bg-blue-500'
  },
  iso27001: {
    id: 'iso27001',
    name: 'ISO 27001:2022',
    description: 'International standard for information security management systems',
    totalControls: 93,
    totalSafeguards: 93,
    difficulty: 'Advanced',
    focus: 'Risk Management',
    icon: Building,
    color: 'bg-green-500'
  },
  soc2: {
    id: 'soc2',
    name: 'SOC 2 Type II',
    description: 'Trust service principles for service organizations',
    totalControls: 297,
    totalSafeguards: 297,
    difficulty: 'Intermediate',
    focus: 'Service Delivery',
    icon: Target,
    color: 'bg-purple-500'
  },
  hipaa_v2: {
    id: 'hipaa_v2',
    name: 'HIPAA Security Rule',
    description: 'Healthcare data protection and privacy requirements',
    totalControls: 90,
    totalSafeguards: 90,
    difficulty: 'Intermediate',
    focus: 'Healthcare Privacy',
    icon: Heart,
    color: 'bg-red-500'
  },
  nist_800_53_v4: {
    id: 'nist_800_53_v4',
    name: 'NIST 800-53 v4',
    description: 'Federal information system security controls',
    totalControls: 669,
    totalSafeguards: 669,
    difficulty: 'Advanced',
    focus: 'Federal Systems',
    icon: Landmark,
    color: 'bg-indigo-500'
  },
  nist_csf_v2: {
    id: 'nist_csf_v2',
    name: 'NIST CSF v2.0',
    description: 'Cybersecurity risk management framework',
    totalControls: 105,
    totalSafeguards: 105,
    difficulty: 'Intermediate',
    focus: 'Risk Management',
    icon: BookOpen,
    color: 'bg-yellow-500'
  }
};

// Helper function to get framework info with fallbacks
const getFrameworkInfo = (framework: DatabaseFramework) => {
  const info = FRAMEWORK_INFO[framework.id];
  if (info) {
    return info;
  }
  
  // Create fallback info for unknown frameworks
  return {
    id: framework.id,
    name: framework.name,
    description: framework.description || 'Compliance framework',
    totalControls: framework.total_controls,
    totalSafeguards: framework.total_controls,
    difficulty: 'Intermediate',
    focus: 'Compliance',
    icon: Shield,
    color: 'bg-gray-500'
  };
};

export default function FrameworkSelector({ 
  selectedFrameworks, 
  onFrameworkToggle, 
  showDetails = true, 
  mode = 'selection',
  onModeChange 
}: FrameworkSelectorProps) {
  const [frameworks, setFrameworks] = useState<DatabaseFramework[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchFrameworks();
  }, []);

  const fetchFrameworks = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/frameworks');
      
      if (!response.ok) {
        throw new Error('Failed to fetch frameworks');
      }
      
      const data = await response.json();
      setFrameworks(data.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load frameworks');
    } finally {
      setLoading(false);
    }
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'Beginner': return 'bg-green-100 text-green-800';
      case 'Intermediate': return 'bg-yellow-100 text-yellow-800';
      case 'Advanced': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Framework Selection
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="animate-pulse">
                <div className="h-20 bg-gray-200 rounded-lg"></div>
              </div>
            ))}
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
          <p className="text-sm text-gray-600">{error}</p>
          <Button onClick={fetchFrameworks} className="mt-4">
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Mode Selection */}
      {onModeChange && (
        <Card>
          <CardHeader>
            <CardTitle>Analysis Mode</CardTitle>
            <CardDescription>
              Choose how you want to work with compliance frameworks
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Select value={mode} onValueChange={onModeChange}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="selection">Framework Selection</SelectItem>
                <SelectItem value="comparison">Framework Comparison</SelectItem>
                <SelectItem value="analysis">Multi-Framework Analysis</SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      )}

      {/* Framework Grid */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Shield className="w-5 h-5" />
              Available Frameworks
            </span>
            <Badge variant="secondary">
              {selectedFrameworks.length} selected
            </Badge>
          </CardTitle>
          <CardDescription>
            Select one or more compliance frameworks for analysis
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className={`grid gap-4 ${
            showDetails ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
          }`}>
            {frameworks.map(framework => {
              const info = getFrameworkInfo(framework);
              const isSelected = selectedFrameworks.includes(framework.id);
              
              const IconComponent = info.icon;
              
              return (
                <TooltipProvider key={framework.id}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Card 
                        className={`cursor-pointer transition-all duration-200 hover:shadow-md ${
                          isSelected 
                            ? 'ring-2 ring-blue-500 border-blue-200' 
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                        onClick={() => onFrameworkToggle(framework.id)}
                      >
                        <CardHeader className="pb-3">
                          <div className="flex items-start justify-between">
                            <div className="flex items-center gap-3">
                              <div className={`p-2 rounded-lg ${info.color} text-white`}>
                                <IconComponent className="w-5 h-5" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <CardTitle className="text-base truncate">
                                  {framework.name}
                                </CardTitle>
                                <CardDescription className="text-xs">
                                  v{framework.version}
                                </CardDescription>
                              </div>
                            </div>
                            <div className="flex items-center">
                              {isSelected ? (
                                <CheckCircle2 className="w-5 h-5 text-blue-500" />
                              ) : (
                                <Circle className="w-5 h-5 text-gray-400" />
                              )}
                            </div>
                          </div>
                        </CardHeader>
                        
                        {showDetails && (
                          <CardContent className="pt-0">
                            <div className="space-y-3">
                              <p className="text-sm text-gray-600 leading-relaxed">
                                {info.description}
                              </p>
                              
                              <div className="flex flex-wrap gap-2">
                                <Badge 
                                  variant="secondary" 
                                  className={getDifficultyColor(info.difficulty)}
                                >
                                  {info.difficulty}
                                </Badge>
                                <Badge variant="outline">
                                  {info.totalControls} controls
                                </Badge>
                                <Badge variant="outline" className="text-xs">
                                  {info.focus}
                                </Badge>
                              </div>
                              
                              {framework.implementation_levels && (
                                <div className="text-xs text-gray-500">
                                  Levels: {framework.implementation_levels.join(', ')}
                                </div>
                              )}
                            </div>
                          </CardContent>
                        )}
                      </Card>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-xs">
                      <div className="space-y-2">
                        <p className="font-medium">{framework.name}</p>
                        <p className="text-xs">{framework.description}</p>
                        <div className="flex gap-2 text-xs">
                          <span>Controls: {framework.total_controls}</span>
                          {framework.implementation_levels && (
                            <span>• Levels: {framework.implementation_levels.length}</span>
                          )}
                        </div>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              );
            })}
          </div>
          
          {frameworks.length === 0 && (
            <div className="text-center py-8">
              <Info className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                No Frameworks Available
              </h3>
              <p className="text-gray-500 mb-4">
                Run the framework migration to load compliance frameworks.
              </p>
              <Button onClick={fetchFrameworks}>
                Refresh
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Selection Summary */}
      {selectedFrameworks.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Selected Frameworks</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {selectedFrameworks.map(frameworkId => {
                const framework = frameworks.find(f => f.id === frameworkId);
                if (!framework) return null;
                const info = getFrameworkInfo(framework);
                
                return (
                  <Badge 
                    key={frameworkId}
                    variant="default"
                    className="flex items-center gap-1"
                  >
                    <info.icon className="w-3 h-3" />
                    {info.name}
                    <button
                      onClick={() => onFrameworkToggle(frameworkId)}
                      className="ml-1 hover:bg-white/20 rounded-full p-0.5"
                    >
                      ×
                    </button>
                  </Badge>
                );
              })}
            </div>
            
            <div className="mt-4 text-xs text-gray-500">
              Total controls to analyze: {
                selectedFrameworks.reduce((total, id) => {
                  const framework = frameworks.find(f => f.id === id);
                  if (!framework) return total;
                  const info = getFrameworkInfo(framework);
                  return total + (info?.totalControls || 0);
                }, 0)
              }
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}