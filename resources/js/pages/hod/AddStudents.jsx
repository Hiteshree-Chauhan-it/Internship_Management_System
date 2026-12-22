import React, { useState } from 'react';
import {
  Upload,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  UserPlus,
} from 'lucide-react';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import { Button } from '../../components/FormFields';
import { api } from '../../api';

export default function HodAddStudents() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg('');
    setImportResult(null);
    setSelectedFile(file);
    setLoading(true);

    try {
      const res = await api.previewStudentImport(file);
      setPreviewData(res);
    } catch (err) {
      setPreviewData(null);
      setErrorMsg(err.message || 'Could not validate the uploaded file.');
    } finally {
      setLoading(false);
    }
  };

  const handleCommitImport = async () => {
    if (!previewData) return;
    const validRows = previewData.rows.filter((r) => r.valid);
    if (validRows.length === 0) {
      setErrorMsg('No valid student rows available to import.');
      return;
    }

    setCommitting(true);
    setErrorMsg('');
    try {
      const res = await api.commitStudentImport(validRows);
      const invalidPreviewRows = previewData.rows.filter((r) => !r.valid);
      const allFailed = [
        ...invalidPreviewRows.map((r) => ({
          rowNumber: r.rowNumber,
          rollNo: r.rollNo,
          name: r.name,
          email: r.email,
          reason: r.reason,
        })),
        ...(res.failedRows || []),
      ];

      setImportResult({
        summary: {
          total: previewData.summary.total,
          imported: res.summary.imported,
          failed: allFailed.length,
          duplicates: previewData.summary.duplicates + (res.summary.duplicates || 0),
        },
        failedRows: allFailed,
      });
      setPreviewData(null);
      setSelectedFile(null);
    } catch (err) {
      setErrorMsg(err.message || 'Bulk student import failed.');
    } finally {
      setCommitting(false);
    }
  };

  const handleDownloadFailedReport = () => {
    if (!importResult?.failedRows?.length) return;
    const headers = ['Row Number', 'Student ID', 'Student Name', 'Email', 'Rejection Reason'];
    const rows = importResult.failedRows.map((r) => [
      r.rowNumber,
      r.rollNo,
      r.name,
      r.email,
      r.reason,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'failed_student_imports.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <Layout title="Add Students — Information Technology">
      <div className="space-y-6">
        {/* Upload & Template Card */}
        <div className="bg-white rounded-lg border border-slate-200 p-6 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-600">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Bulk Student Registration (CSV / Excel)
                </h2>
                <p className="text-xs text-slate-500">
                  Import Information Technology students and automatically create secure login accounts.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => api.downloadStudentImportTemplate('csv')}
              >
                <Download className="w-4 h-4" />
                <span>Sample CSV</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => api.downloadStudentImportTemplate('xlsx')}
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>Sample Excel (.xlsx)</span>
              </Button>
            </div>
          </div>

          <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3.5">
            <strong className="text-slate-800">Required Columns:</strong>{' '}
            <code>student_id</code>, <code>student_name</code>, <code>email</code>,{' '}
            <code>initial_password</code>, <code>batch</code>, <code>semester</code>,{' '}
            <code>division</code>. Passwords are stored securely using Laravel password hashing.
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {errorMsg}
            </div>
          )}

          <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-lg p-8 text-center hover:border-indigo-400 hover:bg-indigo-50/30 transition-colors cursor-pointer">
            <Upload className="w-7 h-7 text-indigo-600 mb-2" />
            <span className="text-sm font-medium text-slate-800">
              {selectedFile ? selectedFile.name : 'Click to upload CSV or Excel (.xlsx) file'}
            </span>
            <span className="text-xs text-slate-500 mt-1">
              Supports .csv and .xlsx up to 5 MB • Preview and validate before importing
            </span>
            <input
              type="file"
              accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          {loading && (
            <p className="text-sm text-slate-500 text-center">Validating uploaded records...</p>
          )}
        </div>

        {/* Validation Preview Table */}
        {previewData && (
          <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-semibold text-slate-900 text-sm">
                  Import Preview ({previewData.summary.total} rows)
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                  Valid: {previewData.summary.valid}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-medium">
                  Invalid: {previewData.summary.invalid}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-medium">
                  Duplicates: {previewData.summary.duplicates}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setPreviewData(null);
                    setSelectedFile(null);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  disabled={previewData.summary.valid === 0 || committing}
                  onClick={handleCommitImport}
                >
                  {committing
                    ? 'Importing...'
                    : `Import ${previewData.summary.valid} Valid Student(s)`}
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-3.5 py-2.5">Row</th>
                    <th className="px-3.5 py-2.5">Student ID</th>
                    <th className="px-3.5 py-2.5">Name</th>
                    <th className="px-3.5 py-2.5">Email</th>
                    <th className="px-3.5 py-2.5">Batch</th>
                    <th className="px-3.5 py-2.5">Semester</th>
                    <th className="px-3.5 py-2.5">Div</th>
                    <th className="px-3.5 py-2.5">Status</th>
                    <th className="px-3.5 py-2.5">Validation Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {previewData.rows.map((r) => (
                    <tr key={r.rowNumber} className={r.valid ? '' : 'bg-rose-50/40'}>
                      <td className="px-3.5 py-2 text-slate-500">{r.rowNumber}</td>
                      <td className="px-3.5 py-2 font-mono font-semibold text-slate-800">{r.rollNo || '—'}</td>
                      <td className="px-3.5 py-2 font-medium text-slate-900">{r.name || '—'}</td>
                      <td className="px-3.5 py-2 text-slate-600">{r.email || '—'}</td>
                      <td className="px-3.5 py-2 text-slate-600">{r.batch || '—'}</td>
                      <td className="px-3.5 py-2 text-slate-600">{r.semester || '—'}</td>
                      <td className="px-3.5 py-2 text-slate-600">{r.division || '—'}</td>
                      <td className="px-3.5 py-2">
                        <StatusBadge status={r.valid ? 'approved' : 'rejected'} />
                      </td>
                      <td className="px-3.5 py-2 text-rose-700">
                        {r.valid ? (
                          <span className="text-emerald-700">Ready to import</span>
                        ) : (
                          r.reason
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Import Completion Summary */}
        {importResult && (
          <div className="bg-white rounded-lg border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {importResult.summary.imported > 0 ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-6 h-6 text-amber-600" />
                )}
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Import Completed
                  </h3>
                  <p className="text-xs text-slate-500">
                    Students can now log in using their email and initial password.
                  </p>
                </div>
              </div>

              {importResult.failedRows.length > 0 && (
                <Button variant="secondary" size="sm" onClick={handleDownloadFailedReport}>
                  <Download className="w-4 h-4" />
                  <span>Download Failed Records ({importResult.failedRows.length})</span>
                </Button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">Total Uploaded</p>
                <p className="text-xl font-bold text-slate-900">{importResult.summary.total}</p>
              </div>
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                <p className="text-xs text-emerald-700">Successfully Registered</p>
                <p className="text-xl font-bold text-emerald-800">{importResult.summary.imported}</p>
              </div>
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200">
                <p className="text-xs text-rose-700">Failed Records</p>
                <p className="text-xl font-bold text-rose-800">{importResult.summary.failed}</p>
              </div>
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                <p className="text-xs text-amber-700">Duplicates</p>
                <p className="text-xl font-bold text-amber-800">{importResult.summary.duplicates}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
