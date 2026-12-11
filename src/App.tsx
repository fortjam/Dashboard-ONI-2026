import React, { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { OperatorModal } from './components/OperatorModal';
import { ModernDashboard } from './components/modern/ModernDashboard';
import type { ModernActiveView } from './components/modern/ModernSidebar';
import type {
  BureauDto,
  DashboardSummary,
  DepartementDto,
} from './utils/oniMetrics';
import {
  DEFAULT_SITE_DESIGN,
  mergeDesignConfig,
  type CustomPageDto,
  type SiteDesignConfig,
} from './utils/siteConfig';

function DashboardShell() {
  const { user, bootstrapStatus, getFreshToken, logout, resetAdminAccount } =
    useAuth();
  const [activeView, setActiveView] = useState<ModernActiveView>('inscriptions');
  const [selectedDepts, setSelectedDepts] = useState<string[]>([]);
  const [selectedCommunes, setSelectedCommunes] = useState<string[]>([]);
  const [communeSearch, setCommuneSearch] = useState('');

  const [departements, setDepartements] = useState<DepartementDto[]>([]);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [bureaus, setBureaus] = useState<BureauDto[]>([]);
  const [siteDesign, setSiteDesign] = useState<SiteDesignConfig>(
    DEFAULT_SITE_DESIGN
  );
  const [customPages, setCustomPages] = useState<CustomPageDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [liveConnected, setLiveConnected] = useState(false);
  const [operatorModalOpen, setOperatorModalOpen] = useState(false);

  const loadSiteConfig = useCallback(async () => {
    try {
      const token = user ? await getFreshToken() : null;
      const res = await fetch(
        token ? '/api/admin/site-config' : '/api/site-config',
        token
          ? { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } }
          : { cache: 'no-store' }
      );
      if (!res.ok) return;
      const data = await res.json();
      if (data?.design) {
        setSiteDesign(mergeDesignConfig(data.design));
      }
      if (Array.isArray(data?.pages)) {
        setCustomPages(data.pages);
      }
    } catch {
      // Non-blocking fallback to default design
    }
  }, [user, getFreshToken]);

  const loadDashboard = useCallback(async (retryAttempt = 0) => {
    try {
      const params = new URLSearchParams();
      if (selectedDepts.length > 0) {
        params.set('departements', selectedDepts.join(','));
      }
      if (selectedCommunes.length > 0) {
        params.set('communes', selectedCommunes.join(','));
      }
      if (communeSearch.trim()) {
        params.set('search', communeSearch.trim());
      }

      const [summaryRes, bureausRes] = await Promise.all([
        fetch(`/api/dashboard/summary?${params.toString()}`, { cache: 'no-store' }),
        fetch('/api/dashboard/bureaus', { cache: 'no-store' }),
      ]);

      if (!summaryRes.ok) {
        if (summaryRes.status >= 500 && retryAttempt < 1) {
          await new Promise((r) => setTimeout(r, 1500));
          return loadDashboard(retryAttempt + 1);
        }
        throw new Error('Impossible de récupérer les statistiques ONI.');
      }

      const summaryJson = await summaryRes.json();
      const nextDepts: DepartementDto[] = summaryJson.departements ?? [];
      setDepartements(nextDepts);
      setSummary(summaryJson.summary ?? null);

      const validDeptCodes = new Set(nextDepts.map((d) => d.code));
      setSelectedDepts((prev) => {
        const filtered = prev.filter((code) => validDeptCodes.has(code));
        return filtered.length === prev.length ? prev : filtered;
      });

      if (bureausRes.ok) {
        const bureausJson = await bureausRes.json();
        setBureaus(bureausJson.bureaus ?? []);
      }

      setError(null);
      setLoading(false);
    } catch (err) {
      if (retryAttempt < 1) {
        await new Promise((r) => setTimeout(r, 1500));
        return loadDashboard(retryAttempt + 1);
      }
      setError(
        err instanceof Error ? err.message : 'Erreur de communication avec le serveur.'
      );
      setLoading(false);
    }
  }, [selectedDepts, selectedCommunes, communeSearch]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    loadSiteConfig();
  }, [loadSiteConfig]);

  // Real-time Server-Sent Events stream for instant dashboard synchronization
  useEffect(() => {
    const es = new EventSource('/api/dashboard/stream');

    es.addEventListener('connected', () => {
      setLiveConnected(true);
    });

    es.addEventListener('stats_updated', (event) => {
      try {
        const parsed = JSON.parse((event as MessageEvent<string>).data || '{}') as {
          importType?: string;
        };
        if (parsed.importType) {
          setSelectedDepts([]);
          setSelectedCommunes([]);
          setCommuneSearch('');
        }
      } catch {
        // Non-JSON payload
      }
      loadDashboard();
    });

    es.addEventListener('bureaus_updated', () => {
      loadDashboard();
    });

    es.addEventListener('config_updated', () => {
      loadSiteConfig();
    });

    es.onerror = () => {
      setLiveConnected(false);
    };

    return () => {
      es.close();
    };
  }, [loadDashboard, loadSiteConfig]);

  const handleToggleDept = (code: string) => {
    setSelectedDepts((prev) =>
      prev.length === 1 && prev[0] === code ? [] : [code]
    );
    setSelectedCommunes([]);
  };

  const handleToggleCommune = (name: string) => {
    setSelectedCommunes((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const handleReset = () => {
    setSelectedDepts([]);
    setSelectedCommunes([]);
    setCommuneSearch('');
  };

  const handleUpdateBureauStatus = async (
    bureauId: number,
    status: 'active' | 'maintenance' | 'high_load'
  ) => {
    const token = await getFreshToken();
    if (!token) return;
    const res = await fetch(`/api/bureaus/${bureauId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await loadDashboard();
    }
  };

  return (
    <>
      <ModernDashboard
        activeView={activeView}
        onSelectView={setActiveView}
        design={siteDesign}
        customPages={customPages}
        departements={departements}
        summary={summary}
        bureaus={bureaus}
        loading={loading}
        error={error}
        liveConnected={liveConnected}
        isAuthenticated={Boolean(user)}
        user={user}
        hasEnvAdmin={Boolean(bootstrapStatus?.hasEnvAdmin)}
        getFreshToken={getFreshToken}
        selectedDepts={selectedDepts}
        selectedCommunes={selectedCommunes}
        communeSearch={communeSearch}
        onToggleDept={handleToggleDept}
        onClearDepts={() => {
          setSelectedDepts([]);
          setSelectedCommunes([]);
        }}
        onToggleCommune={handleToggleCommune}
        onClearCommunes={() => setSelectedCommunes([])}
        onCommuneSearchChange={setCommuneSearch}
        onReset={handleReset}
        onRefresh={loadDashboard}
        onConfigUpdated={loadSiteConfig}
        onOpenOperatorModal={() => setOperatorModalOpen(true)}
        onLogout={async () => {
          await logout();
          setActiveView('inscriptions');
        }}
        onResetAdmin={async () => {
          const result = await resetAdminAccount();
          if (result.ok) {
            setActiveView('inscriptions');
            setOperatorModalOpen(true);
          }
          return result;
        }}
        onUpdateBureauStatus={handleUpdateBureauStatus}
      />
      <OperatorModal
        open={operatorModalOpen}
        onClose={() => setOperatorModalOpen(false)}
        communes={summary?.communes ?? []}
        selectedDepts={selectedDepts}
        selectedCommunes={selectedCommunes}
        onOperationSuccess={loadDashboard}
        onAuthSuccess={() => {
          setActiveView('admin');
          setOperatorModalOpen(false);
        }}
      />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <DashboardShell />
    </AuthProvider>
  );
}
