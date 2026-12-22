import React, { useEffect, useState } from 'react';
import { Building2, Download, ExternalLink, MapPin } from 'lucide-react';
import Layout from '../components/Layout';
import DataTable from '../components/DataTable';
import { Button } from '../components/FormFields';
import { api } from '../api';

export default function CompanyPartners() {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    setLoading(true);
    api
      .getCompanyPartners('')
      .then((res) => {
        setCompanies(res.companies || []);
      })
      .catch((err) => {
        setErrorMsg(err.message || 'Could not load company partners.');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const filtered = companies.filter((c) => {
    const q = search.toLowerCase();
    return (
      !q ||
      (c.name || '').toLowerCase().includes(q) ||
      (c.location || '').toLowerCase().includes(q) ||
      (c.industry || '').toLowerCase().includes(q)
    );
  });

  const handleDownloadPdf = async () => {
    setErrorMsg('');
    setDownloading(true);
    try {
      await api.downloadCompanyPartnersPdf(search);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to download Company Partners PDF.');
    } finally {
      setDownloading(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Company Name',
      render: (row) => (
        <div className="flex items-center gap-2">
          <Building2 className="w-4 h-4 text-indigo-600 shrink-0" />
          <div>
            <p className="font-medium text-slate-900">{row.name}</p>
            <p className="text-xs text-slate-500">
              {row.projectsCount} project{row.projectsCount === 1 ? '' : 's'} • {row.studentsCount} student{row.studentsCount === 1 ? '' : 's'}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'location',
      label: 'Company Location',
      render: (row) => (
        <span className="inline-flex items-center gap-1 text-slate-700">
          <MapPin className="w-3.5 h-3.5 text-slate-400" />
          {row.location || '—'}
        </span>
      ),
    },
    {
      key: 'industry',
      label: 'Industry',
      render: (row) => row.industry || '—',
    },
    {
      key: 'website',
      label: 'Company Website URL',
      render: (row) =>
        row.website ? (
          <a
            href={row.website}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline max-w-[200px] truncate"
          >
            <span className="truncate">{row.website}</span>
            <ExternalLink className="w-3 h-3 shrink-0" />
          </a>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
    {
      key: 'linkedin',
      label: 'Company LinkedIn URL',
      render: (row) =>
        row.linkedin ? (
          <a
            href={row.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline max-w-[200px] truncate"
          >
            <span className="truncate">{row.linkedin}</span>
            <ExternalLink className="w-3 h-3 shrink-0" />
          </a>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
  ];

  return (
    <Layout title="Company Partners">
      <div className="space-y-4">
        {errorMsg && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {errorMsg}
          </div>
        )}

        <DataTable
          columns={columns}
          data={filtered}
          loading={loading}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search company name, location, or industry..."
          emptyMessage="No approved and allocated partner companies yet."
          actions={
            <Button
              variant="secondary"
              size="sm"
              onClick={handleDownloadPdf}
              disabled={downloading || companies.length === 0}
            >
              <Download className="w-4 h-4 text-rose-600" />
              <span>{downloading ? 'Generating PDF...' : 'Download Company List PDF'}</span>
            </Button>
          }
        />
      </div>
    </Layout>
  );
}
