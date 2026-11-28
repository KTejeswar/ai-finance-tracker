import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createTransaction, classifyTransaction } from '@/lib/api/transactions';
import {
  INCOME_CATEGORY_OPTIONS,
  EXPENSE_CATEGORY_OPTIONS,
  INCOME_CATEGORY_SET,
  EXPENSE_CATEGORY_SET,
} from '@/lib/categories';
import { toNoonUtcIso } from '@/lib/date';
import { Button } from '@/components/button';
import { Label } from '@/components/label';
import {
  UploadCloud,
  Trash2,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
} from 'lucide-react';
import { toast } from 'sonner';

interface ParsedTransaction {
  id: string;
  date: string;
  description: string;
  category: string;
  type: 'income' | 'expense';
  amount: number;
  selected: boolean;
  classificationSource: 'ai' | 'keyword';
}

interface FailedImportRow {
  item: ParsedTransaction;
  error: string;
}

const SAMPLE_SMS_MESSAGES = `Debited: Rs. 450.00 from A/C XX1234 on 18-11-2026 at Swiggy. UPI Ref 412345
Debited: Rs. 1,850.00 from A/C XX1234 on 15-11-2026 for BESCOM Electricity Bill.
Credited: Rs. 85,000.00 to A/C XX1234 on 01-11-2026 from TechCorp Monthly Salary.`;

const formatINR = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);

function validateRow(item: ParsedTransaction): string | null {
  if (!item.date || Number.isNaN(new Date(item.date).getTime())) {
    return 'Missing or invalid date';
  }
  if (!Number.isFinite(item.amount) || item.amount <= 0) {
    return 'Amount must be greater than ₹0';
  }
  if (item.type !== 'income' && item.type !== 'expense') {
    return 'Unsupported transaction type';
  }
  const validSet = item.type === 'income' ? INCOME_CATEGORY_SET : EXPENSE_CATEGORY_SET;
  if (!validSet.has(item.category)) {
    return `Invalid category for ${item.type}`;
  }
  return null;
}

function fallbackClassify(desc: string, type: 'income' | 'expense'): string {
  const lower = desc.toLowerCase();
  if (type === 'income') {
    if (lower.includes('salary') || lower.includes('payroll') || lower.includes('stipend')) {
      return 'salary';
    }
    if (lower.includes('freelance') || lower.includes('gig') || lower.includes('consulting')) {
      return 'freelance';
    }
    if (lower.includes('invest') || lower.includes('dividend') || lower.includes('mutual fund')) {
      return 'investment';
    }
    if (lower.includes('rent')) return 'rental';
    if (lower.includes('refund')) return 'refund';
    if (lower.includes('interest')) return 'interest';
    if (lower.includes('gift') || lower.includes('cashback')) return 'gift';
    if (lower.includes('business') || lower.includes('invoice')) return 'business';
    return 'other';
  }

  if (lower.includes('rent') || lower.includes('landlord') || lower.includes('flat') || lower.includes('housing')) {
    return 'housing';
  }
  if (
    lower.includes('dmart') ||
    lower.includes('grocery') ||
    lower.includes('supermarket') ||
    lower.includes('food') ||
    lower.includes('swiggy') ||
    lower.includes('zomato') ||
    lower.includes('restaurant') ||
    lower.includes('cafe')
  ) {
    return 'food';
  }
  if (lower.includes('amazon') || lower.includes('flipkart') || lower.includes('myntra') || lower.includes('shopping')) {
    return 'shopping';
  }
  if (
    lower.includes('airtel') ||
    lower.includes('jio') ||
    lower.includes('bescom') ||
    lower.includes('electricity') ||
    lower.includes('broadband') ||
    lower.includes('bill') ||
    lower.includes('recharge')
  ) {
    return 'utilities';
  }
  if (
    lower.includes('uber') ||
    lower.includes('ola') ||
    lower.includes('metro') ||
    lower.includes('fuel') ||
    lower.includes('petrol') ||
    lower.includes('cab')
  ) {
    return 'transportation';
  }
  if (lower.includes('hospital') || lower.includes('pharmacy') || lower.includes('medical') || lower.includes('doctor')) {
    return 'healthcare';
  }
  if (lower.includes('movie') || lower.includes('netflix') || lower.includes('spotify') || lower.includes('pvr')) {
    return 'entertainment';
  }
  if (lower.includes('school') || lower.includes('college') || lower.includes('tuition') || lower.includes('book')) {
    return 'education';
  }
  if (lower.includes('flight') || lower.includes('train') || lower.includes('irctc') || lower.includes('travel')) {
    return 'travel';
  }
  return 'other';
}

export default function BankSyncPage() {
  const queryClient = useQueryClient();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [inputMode, setInputMode] = useState<'sms' | 'csv'>('sms');

  const [smsText, setSmsText] = useState('');
  const [csvFileName, setCsvFileName] = useState('');
  const [isDraggingCsv, setIsDraggingCsv] = useState(false);
  const [step1Error, setStep1Error] = useState('');
  const [isParsing, setIsParsing] = useState(false);

  const [parsedItems, setParsedItems] = useState<ParsedTransaction[]>([]);
  const [onlyNeedsReview, setOnlyNeedsReview] = useState(false);
  const [usedFallbackCount, setUsedFallbackCount] = useState(0);
  const [isImporting, setIsImporting] = useState(false);

  const [importedCount, setImportedCount] = useState(0);
  const [skippedCount, setSkippedCount] = useState(0);
  const [failedRows, setFailedRows] = useState<FailedImportRow[]>([]);

  const selectAllRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const { mutateAsync: createTxMutate } = useMutation({
    mutationFn: createTransaction,
  });

  const rowValidations = useMemo(() => {
    const map = new Map<string, string | null>();
    parsedItems.forEach((item) => {
      map.set(item.id, validateRow(item));
    });
    return map;
  }, [parsedItems]);

  const rowsNeedingAttention = useMemo(
    () => parsedItems.filter((item) => rowValidations.get(item.id) !== null).length,
    [parsedItems, rowValidations]
  );

  const selectedItems = useMemo(() => parsedItems.filter((item) => item.selected), [parsedItems]);

  const selectedIncomeTotal = useMemo(
    () =>
      selectedItems
        .filter((item) => item.type === 'income')
        .reduce((sum, item) => sum + (Number.isFinite(item.amount) ? item.amount : 0), 0),
    [selectedItems]
  );

  const selectedExpenseTotal = useMemo(
    () =>
      selectedItems
        .filter((item) => item.type === 'expense')
        .reduce((sum, item) => sum + (Number.isFinite(item.amount) ? item.amount : 0), 0),
    [selectedItems]
  );

  const visibleItems = useMemo(() => {
    if (!onlyNeedsReview) return parsedItems;
    return parsedItems.filter((item) => rowValidations.get(item.id) !== null);
  }, [parsedItems, onlyNeedsReview, rowValidations]);

  const allSelected = parsedItems.length > 0 && selectedItems.length === parsedItems.length;
  const someSelected = selectedItems.length > 0 && selectedItems.length < parsedItems.length;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

  const handleAnalyzeSms = async () => {
    if (isParsing) return;
    if (!smsText.trim()) {
      setStep1Error('Paste one or more bank or UPI SMS messages first.');
      return;
    }

    setStep1Error('');
    setIsParsing(true);

    const lines = smsText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    const tempResults: ParsedTransaction[] = [];
    let fallbackCounter = 0;

    try {
      for (let index = 0; index < lines.length; index++) {
        const line = lines[index];
        let amount = 0;
        const amountMatch = line.match(/(?:Rs\.?|INR)\s*([0-9,]+(?:\.[0-9]{1,2})?)/i);
        if (amountMatch) {
          amount = parseFloat(amountMatch[1].replace(/,/g, ''));
        } else {
          const altMatch = line.match(
            /(?:debited|credited|spent|paid)\s+(?:by|for|with)?\s*([0-9,]+(?:\.[0-9]{1,2})?)/i
          );
          if (altMatch) {
            amount = parseFloat(altMatch[1].replace(/,/g, ''));
          }
        }
        if (amount <= 0 || Number.isNaN(amount)) continue;

        let type: 'income' | 'expense' = 'expense';
        const debitKeywords = /debit|spent|paid|charged|withdrawn|sent/i;
        const creditKeywords = /credit|received|added|deposited|earned/i;
        if (creditKeywords.test(line) && !debitKeywords.test(line)) {
          type = 'income';
        }

        let description = 'Bank Sync Alert';
        const merchantMatch = line.match(
          /(?:at|to|for|from|transfer to)\s+([A-Z0-9\s&.-]+?)(?:\s+on|\s+Ref|\s+UPI|\.|$)/i
        );
        if (merchantMatch) {
          description = merchantMatch[1]
            .replace(/(?:Ref|UPI|A\/c|Acct|No|using|card|wallet|on|date|via).*/i, '')
            .trim();
        } else {
          const bankMatch = line.match(/(HDFC|SBI|ICICI|Axis|Paytm|GPay|PhonePe|Amazon)/i);
          if (bankMatch) {
            description = `${bankMatch[1]} Transaction`;
          }
        }
        if (!description) description = 'Bank Sync Alert';
        if (description.length > 40) description = description.substring(0, 40);

        let dateStr = new Date().toISOString().split('T')[0];
        const dmyMatch = line.match(/([0-9]{1,2})[-/]([0-9]{1,2})[-/]([0-9]{4})/);
        if (dmyMatch) {
          dateStr = `${dmyMatch[3]}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`;
        } else {
          const ymdMatch = line.match(/([0-9]{4})[-/]([0-9]{1,2})[-/]([0-9]{1,2})/);
          if (ymdMatch) {
            dateStr = `${ymdMatch[1]}-${ymdMatch[2].padStart(2, '0')}-${ymdMatch[3].padStart(2, '0')}`;
          }
        }

        let category = type === 'income' ? 'salary' : 'other';
        let classificationSource: 'ai' | 'keyword' = 'keyword';
        try {
          const res = await classifyTransaction(description, type);
          const validSet = type === 'income' ? INCOME_CATEGORY_SET : EXPENSE_CATEGORY_SET;
          if (res?.category && validSet.has(res.category)) {
            category = res.category;
            classificationSource = 'ai';
          } else {
            category = fallbackClassify(description, type);
            fallbackCounter++;
          }
        } catch {
          category = fallbackClassify(description, type);
          fallbackCounter++;
        }

        tempResults.push({
          id: `sms-${index}-${Date.now()}`,
          date: dateStr,
          description,
          category,
          type,
          amount,
          selected: true,
          classificationSource,
        });
      }

      if (tempResults.length === 0) {
        setStep1Error('No valid transaction amounts were detected in the pasted messages.');
        return;
      }

      setParsedItems(tempResults);
      setUsedFallbackCount(fallbackCounter);
      setOnlyNeedsReview(false);
      setStep(2);
    } catch (err: unknown) {
      setStep1Error(err instanceof Error ? err.message : 'Unable to parse messages.');
    } finally {
      setIsParsing(false);
    }
  };

  const processCsvFile = (file: File) => {
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setStep1Error('Select a valid .csv file.');
      return;
    }

    setStep1Error('');
    setCsvFileName(file.name);

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) {
        setStep1Error('The selected CSV file is empty.');
        return;
      }

      const lines = text
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 0);
      if (lines.length <= 1) {
        setStep1Error('CSV file must include a header row and at least one transaction row.');
        return;
      }

      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
      const dateIdx = headers.findIndex((h) => h.includes('date') || h.includes('period'));
      const descIdx = headers.findIndex(
        (h) =>
          h.includes('desc') ||
          h.includes('merchant') ||
          h.includes('particular') ||
          h.includes('narrat') ||
          h.includes('source')
      );
      const amtIdx = headers.findIndex(
        (h) =>
          h.includes('amount') ||
          h.includes('value') ||
          h.includes('rs') ||
          h.includes('rupees') ||
          h.includes('spent')
      );
      const typeIdx = headers.findIndex(
        (h) => h.includes('type') || h.includes('debit') || h.includes('credit')
      );

      if (dateIdx === -1 || amtIdx === -1) {
        setStep1Error('CSV header must include both a "Date" column and an "Amount" column.');
        return;
      }

      const tempResults: ParsedTransaction[] = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.trim().replace(/^["']|["']$/g, ''));
        if (cols.length < Math.max(dateIdx, amtIdx) + 1) continue;

        const amount = parseFloat(cols[amtIdx].replace(/,/g, ''));
        if (Number.isNaN(amount) || amount <= 0) continue;

        let dateStr = '';
        const parsedDate = new Date(cols[dateIdx]);
        if (!Number.isNaN(parsedDate.getTime())) {
          dateStr = parsedDate.toISOString().split('T')[0];
        }

        const rawDesc = descIdx !== -1 ? cols[descIdx] : '';
        const description = (rawDesc || 'CSV Transaction').substring(0, 40);

        let type: 'income' | 'expense' = 'expense';
        if (typeIdx !== -1) {
          const rawType = cols[typeIdx].toLowerCase();
          if (
            rawType.includes('credit') ||
            rawType.includes('cr') ||
            rawType.includes('income') ||
            rawType.includes('dep')
          ) {
            type = 'income';
          }
        } else if (
          description.toLowerCase().includes('salary') ||
          description.toLowerCase().includes('paycheck') ||
          description.toLowerCase().includes('dividend')
        ) {
          type = 'income';
        }

        tempResults.push({
          id: `csv-${i}-${Date.now()}`,
          date: dateStr,
          description,
          category: fallbackClassify(description, type),
          type,
          amount,
          selected: true,
          classificationSource: 'keyword',
        });
      }

      if (tempResults.length === 0) {
        setStep1Error('No valid transaction rows were found in the CSV file.');
        return;
      }

      setParsedItems(tempResults);
      setUsedFallbackCount(tempResults.length);
      setOnlyNeedsReview(false);
      setStep(2);
    };
    reader.readAsText(file);
  };

  const updateItem = (id: string, patch: Partial<ParsedTransaction>) => {
    setParsedItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const removeItem = (id: string) => {
    setParsedItems((prev) => prev.filter((item) => item.id !== id));
  };

  const toggleSelectAll = (checked: boolean) => {
    setParsedItems((prev) => prev.map((item) => ({ ...item, selected: checked })));
  };

  const runImport = async (rowsToImport: ParsedTransaction[], skipped: number) => {
    if (isImporting) return;
    setIsImporting(true);

    let successCount = 0;
    const failures: FailedImportRow[] = [];

    for (const item of rowsToImport) {
      try {
        await createTxMutate({
          description: item.description.trim() || (item.type === 'income' ? 'Income' : 'Expense'),
          amount: item.amount,
          type: item.type,
          category: item.category,
          date: toNoonUtcIso(item.date),
          notes: 'Imported via Bank & UPI Sync',
        });
        successCount++;
      } catch (err: unknown) {
        failures.push({
          item,
          error: err instanceof Error ? err.message : 'Request failed',
        });
      }
    }

    if (successCount > 0) {
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['incomes'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['dashboardWindow'] });
    }

    setImportedCount(successCount);
    setSkippedCount(skipped);
    setFailedRows(failures);
    setIsImporting(false);
    setStep(3);

    if (failures.length === 0 && successCount > 0) {
      toast.success(`Imported ${successCount} transaction${successCount === 1 ? '' : 's'}.`);
    } else if (successCount > 0 && failures.length > 0) {
      toast.warning(`Imported ${successCount}, failed ${failures.length}.`);
    } else if (failures.length > 0) {
      toast.error('Import failed for selected rows.');
    }
  };

  const handleConfirmImport = () => {
    if (isImporting) return;
    if (selectedItems.length === 0) {
      toast.error('Select at least one row to import.');
      return;
    }

    const invalidSelected = selectedItems.filter((item) => rowValidations.get(item.id) !== null);
    if (invalidSelected.length > 0) {
      setOnlyNeedsReview(true);
      toast.error(
        `Fix ${invalidSelected.length} selected row${invalidSelected.length === 1 ? '' : 's'} needing review before importing.`
      );
      return;
    }

    const skipped = parsedItems.length - selectedItems.length;
    void runImport(selectedItems, skipped);
  };

  const handleRetryFailed = () => {
    if (isImporting || failedRows.length === 0) return;
    void runImport(
      failedRows.map((f) => f.item),
      0
    );
  };

  const handleResetAll = () => {
    setStep(1);
    setSmsText('');
    setCsvFileName('');
    setStep1Error('');
    setParsedItems([]);
    setFailedRows([]);
    setImportedCount(0);
    setSkippedCount(0);
    setOnlyNeedsReview(false);
    setUsedFallbackCount(0);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#F4F6FA] leading-tight">
          Bank &amp; UPI Sync
        </h1>
        <p className="text-sm text-[#B4BED0]">
          Import transactions from bank messages or CSV statements. This does not connect directly
          to your bank.
        </p>
      </div>

      {/* 3-Step Workflow Bar */}
      <nav aria-label="Import progress" className="luminous-card rounded-2xl p-4">
        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { num: 1, title: 'Add data' },
            { num: 2, title: 'Review' },
            { num: 3, title: 'Import result' },
          ].map((s) => {
            const isCurrent = step === s.num;
            const isCompleted = step > s.num;
            return (
              <li
                key={s.num}
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm ${
                  isCurrent
                    ? 'border-[#818CF8]/40 bg-[#818CF8]/12 text-[#F4F6FA] font-semibold'
                    : isCompleted
                    ? 'border-emerald-400/30 bg-emerald-500/10 text-[#6EE7B7] font-medium'
                    : 'border-white/8 bg-[#0D111A] text-[#94A3B8]'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                    isCurrent
                      ? 'bg-[#C7D2FE] text-[#111425]'
                      : isCompleted
                      ? 'bg-[#6EE7B7] text-[#111425]'
                      : 'bg-[#171C28] text-[#B4BED0]'
                  }`}
                >
                  {s.num}
                </span>
                <span>{s.title}</span>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* STEP 1: ADD DATA */}
      {step === 1 && (
        <section className="luminous-card rounded-2xl p-6 space-y-6">
          <div role="tablist" aria-label="Import source" className="flex border-b border-white/8 gap-2">
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'sms'}
              onClick={() => {
                setInputMode('sms');
                setStep1Error('');
              }}
              className={`min-h-[44px] px-4 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
                inputMode === 'sms'
                  ? 'border-[#818CF8] text-[#F4F6FA]'
                  : 'border-transparent text-[#94A3B8] hover:text-[#F4F6FA]'
              }`}
            >
              Paste SMS alerts
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'csv'}
              onClick={() => {
                setInputMode('csv');
                setStep1Error('');
              }}
              className={`min-h-[44px] px-4 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
                inputMode === 'csv'
                  ? 'border-[#818CF8] text-[#F4F6FA]'
                  : 'border-transparent text-[#94A3B8] hover:text-[#F4F6FA]'
              }`}
            >
              Upload CSV statement
            </button>
          </div>

          {step1Error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[10px] border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-[#FDA4AF]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{step1Error}</span>
            </div>
          )}

          {inputMode === 'sms' ? (
            <div className="space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <Label htmlFor="sms-import-input">Bank or UPI SMS messages (one per line)</Label>
                <button
                  type="button"
                  onClick={() => {
                    setSmsText(SAMPLE_SMS_MESSAGES);
                    setStep1Error('');
                  }}
                  className="self-start sm:self-auto text-xs font-medium text-[#A5B4FC] hover:text-[#C7D2FE] py-1 cursor-pointer"
                >
                  Try sample messages
                </button>
              </div>

              <textarea
                id="sms-import-input"
                value={smsText}
                onChange={(e) => setSmsText(e.target.value)}
                rows={7}
                placeholder="Example: Debited: Rs. 450.00 from A/C XX1234 on 18-11-2026 at Swiggy. UPI Ref 412345"
                className="w-full rounded-[10px] border border-white/12 bg-[#0D111A] p-4 text-sm text-[#F4F6FA] placeholder:text-[#64748B] font-mono leading-relaxed focus:border-[#818CF8] focus:outline-none focus:ring-2 focus:ring-[#A5B4FC]"
              />

              <p className="text-xs text-[#94A3B8]">
                Supported format: lines containing <span className="font-medium text-[#B4BED0]">Rs.</span> or{' '}
                <span className="font-medium text-[#B4BED0]">INR</span> amounts with debit/credit keywords.
                Categories are suggested by AI when available, or local keyword matching otherwise.
              </p>

              <div className="flex justify-end">
                <Button
                  type="button"
                  disabled={isParsing}
                  onClick={handleAnalyzeSms}
                  className="cursor-pointer font-semibold"
                >
                  {isParsing ? 'Parsing messages...' : 'Parse messages'}
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingCsv(true);
                }}
                onDragLeave={() => setIsDraggingCsv(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingCsv(false);
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped) processCsvFile(dropped);
                }}
                className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
                  isDraggingCsv
                    ? 'border-[#818CF8] bg-[#818CF8]/10'
                    : 'border-white/14 bg-[#0D111A]'
                }`}
              >
                <UploadCloud className="mx-auto h-9 w-9 text-[#94A3B8] mb-3" aria-hidden="true" />
                <p className="text-sm font-medium text-[#F4F6FA]">
                  {csvFileName ? `Selected file: ${csvFileName}` : 'Drag and drop a CSV statement here'}
                </p>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  Required columns: <span className="font-medium text-[#B4BED0]">Date</span> and{' '}
                  <span className="font-medium text-[#B4BED0]">Amount</span> (optional Description and Type).
                </p>

                <div className="mt-4">
                  <input
                    ref={csvInputRef}
                    id="csv-file-picker"
                    type="file"
                    accept=".csv"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) processCsvFile(f);
                    }}
                    className="sr-only"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => csvInputRef.current?.click()}
                    className="cursor-pointer"
                  >
                    Choose CSV file
                  </Button>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* STEP 2: REVIEW (Selective Luminous Conic Rim on Review Container) */}
      {step === 2 && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <div className="luminous-card rounded-xl p-4">
              <p className="text-xs font-medium text-[#94A3B8]">Detected</p>
              <p className="mt-1 text-xl font-bold text-[#F4F6FA] tabular-nums">
                {parsedItems.length}
              </p>
            </div>
            <div className="luminous-card rounded-xl p-4">
              <p className="text-xs font-medium text-[#94A3B8]">Selected</p>
              <p className="mt-1 text-xl font-bold text-[#F4F6FA] tabular-nums">
                {selectedItems.length}
              </p>
            </div>
            <div className="luminous-card rounded-xl p-4">
              <p className="text-xs font-medium text-[#94A3B8]">Selected income</p>
              <p className="mt-1 text-xl font-bold text-[#6EE7B7] tabular-nums">
                {formatINR(selectedIncomeTotal)}
              </p>
            </div>
            <div className="luminous-card rounded-xl p-4">
              <p className="text-xs font-medium text-[#94A3B8]">Selected expenses</p>
              <p className="mt-1 text-xl font-bold text-[#FDA4AF] tabular-nums">
                {formatINR(selectedExpenseTotal)}
              </p>
            </div>
            <div className="luminous-card rounded-xl p-4 col-span-2 sm:col-span-1">
              <p className="text-xs font-medium text-[#94A3B8]">Needs attention</p>
              <p
                className={`mt-1 text-xl font-bold tabular-nums ${
                  rowsNeedingAttention > 0 ? 'text-[#FCD34D]' : 'text-[#F4F6FA]'
                }`}
              >
                {rowsNeedingAttention}
              </p>
            </div>
          </div>

          {usedFallbackCount > 0 && (
            <div
              role="status"
              className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-xs text-[#FCD34D]"
            >
              {usedFallbackCount} row{usedFallbackCount === 1 ? '' : 's'} categorized using local
              keyword matching (AI classification was not used for those rows). Review categories
              before importing.
            </div>
          )}

          {/* Selective Conic Rim around Focused Import-Review Panel */}
          <section className="conic-rim">
            <div className="conic-rim-inner overflow-hidden">
              <div className="flex flex-col gap-3 border-b border-white/8 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={isImporting}
                    onClick={() => setStep(1)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-white/12 bg-[#171C28] px-3 text-sm font-medium text-[#F4F6FA] hover:bg-[#1D2433] cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Back</span>
                  </button>

                  <label className="inline-flex min-h-[44px] items-center gap-2 text-sm text-[#B4BED0] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={onlyNeedsReview}
                      onChange={(e) => setOnlyNeedsReview(e.target.checked)}
                      className="h-4 w-4 rounded border-white/20 bg-[#0D111A] text-[#818CF8]"
                    />
                    <span>Show only rows needing attention ({rowsNeedingAttention})</span>
                  </label>
                </div>

                <Button
                  type="button"
                  disabled={isImporting || selectedItems.length === 0}
                  onClick={handleConfirmImport}
                  className="cursor-pointer font-semibold"
                >
                  {isImporting ? 'Importing...' : `Import selected (${selectedItems.length})`}
                </Button>
              </div>

              {visibleItems.length === 0 ? (
                <div className="px-6 py-12 text-center text-sm text-[#B4BED0]">
                  {onlyNeedsReview
                    ? 'No rows need attention. Uncheck the filter to view all rows.'
                    : 'No rows left in preview. Go back to add data.'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[780px] text-left text-sm">
                    <thead className="border-b border-white/8 bg-[#171C28]/70 text-xs font-semibold text-[#94A3B8]">
                      <tr>
                        <th scope="col" className="px-4 py-3 w-12">
                          <input
                            ref={selectAllRef}
                            type="checkbox"
                            aria-label="Select all rows"
                            checked={allSelected}
                            onChange={(e) => toggleSelectAll(e.target.checked)}
                            className="h-4 w-4 rounded border-white/20 bg-[#0D111A] text-[#818CF8]"
                          />
                        </th>
                        <th scope="col" className="px-3 py-3">Date</th>
                        <th scope="col" className="px-3 py-3">Type</th>
                        <th scope="col" className="px-3 py-3">Description / Merchant</th>
                        <th scope="col" className="px-3 py-3">Category</th>
                        <th scope="col" className="px-3 py-3 text-right">Amount (INR)</th>
                        <th scope="col" className="px-3 py-3">Status</th>
                        <th scope="col" className="px-3 py-3 text-right">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/8">
                      {visibleItems.map((item) => {
                        const rowErr = rowValidations.get(item.id);
                        const catOptions =
                          item.type === 'income'
                            ? INCOME_CATEGORY_OPTIONS
                            : EXPENSE_CATEGORY_OPTIONS;
                        return (
                          <tr key={item.id} className="hover:bg-[#171C28]/60">
                            <td className="px-4 py-2.5">
                              <input
                                type="checkbox"
                                aria-label={`Select ${item.description}`}
                                checked={item.selected}
                                onChange={(e) => updateItem(item.id, { selected: e.target.checked })}
                                className="h-4 w-4 rounded border-white/20 bg-[#0D111A] text-[#818CF8]"
                              />
                            </td>
                            <td className="px-3 py-2.5">
                              <input
                                type="date"
                                aria-label={`Date for ${item.description}`}
                                value={item.date}
                                onChange={(e) => updateItem(item.id, { date: e.target.value })}
                                className="rounded-lg border border-transparent hover:border-white/15 focus:border-[#818CF8] bg-transparent px-2 py-1.5 text-sm text-[#F4F6FA] tabular-nums"
                              />
                            </td>
                            <td className="px-3 py-2.5">
                              <select
                                aria-label={`Type for ${item.description}`}
                                value={item.type}
                                onChange={(e) => {
                                  const newType = e.target.value as 'income' | 'expense';
                                  updateItem(item.id, {
                                    type: newType,
                                    category: newType === 'income' ? 'salary' : 'other',
                                  });
                                }}
                                className="rounded-lg border border-transparent hover:border-white/15 focus:border-[#818CF8] bg-[#11151F] px-2 py-1.5 text-sm font-medium text-[#F4F6FA]"
                              >
                                <option value="expense">Expense</option>
                                <option value="income">Income</option>
                              </select>
                            </td>
                            <td className="px-3 py-2.5">
                              <input
                                type="text"
                                aria-label="Description"
                                value={item.description}
                                onChange={(e) => updateItem(item.id, { description: e.target.value })}
                                className="w-full min-w-[160px] rounded-lg border border-transparent hover:border-white/15 focus:border-[#818CF8] bg-transparent px-2 py-1.5 text-sm font-medium text-[#F4F6FA]"
                              />
                            </td>
                            <td className="px-3 py-2.5">
                              <select
                                aria-label={`Category for ${item.description}`}
                                value={item.category}
                                onChange={(e) => updateItem(item.id, { category: e.target.value })}
                                className="rounded-lg border border-transparent hover:border-white/15 focus:border-[#818CF8] bg-[#11151F] px-2 py-1.5 text-sm text-[#B4BED0]"
                              >
                                {catOptions.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.emoji} {opt.label}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                aria-label={`Amount for ${item.description}`}
                                value={Number.isNaN(item.amount) ? '' : item.amount}
                                onChange={(e) =>
                                  updateItem(item.id, { amount: parseFloat(e.target.value) })
                                }
                                className="w-28 text-right rounded-lg border border-transparent hover:border-white/15 focus:border-[#818CF8] bg-transparent px-2 py-1.5 text-sm font-semibold text-[#F4F6FA] tabular-nums"
                              />
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              {rowErr ? (
                                <span className="inline-flex rounded-full border border-rose-500/35 bg-rose-500/15 px-2.5 py-0.5 text-xs font-medium text-[#FDA4AF]">
                                  {rowErr}
                                </span>
                              ) : (
                                <span className="inline-flex rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-[#6EE7B7]">
                                  Ready
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => removeItem(item.id)}
                                aria-label={`Remove ${item.description}`}
                                className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-[#94A3B8] hover:bg-rose-500/15 hover:text-[#FDA4AF] cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* STEP 3: RESULT */}
      {step === 3 && (
        <section className="luminous-card rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-3">
            {failedRows.length > 0 ? (
              <AlertTriangle className="h-6 w-6 shrink-0 text-[#FCD34D] mt-0.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-6 w-6 shrink-0 text-[#6EE7B7] mt-0.5" aria-hidden="true" />
            )}
            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-[#F4F6FA]">
                {failedRows.length === 0
                  ? 'Import complete'
                  : importedCount > 0
                  ? 'Import partially completed'
                  : 'Import failed'}
              </h2>
              <p className="text-sm text-[#B4BED0]">
                {failedRows.length === 0
                  ? 'All selected transactions have been saved to your ledger.'
                  : 'Some rows could not be saved. Review the errors below and retry.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-white/8 bg-[#171C28] p-4">
              <p className="text-xs font-medium text-[#94A3B8]">Imported</p>
              <p className="mt-1 text-2xl font-bold text-[#6EE7B7] tabular-nums">
                {importedCount}
              </p>
            </div>
            <div className="rounded-xl border border-white/8 bg-[#171C28] p-4">
              <p className="text-xs font-medium text-[#94A3B8]">Failed</p>
              <p
                className={`mt-1 text-2xl font-bold tabular-nums ${
                  failedRows.length > 0 ? 'text-[#FDA4AF]' : 'text-[#F4F6FA]'
                }`}
              >
                {failedRows.length}
              </p>
            </div>
            <div className="rounded-xl border border-white/8 bg-[#171C28] p-4">
              <p className="text-xs font-medium text-[#94A3B8]">Skipped (unselected)</p>
              <p className="mt-1 text-2xl font-bold text-[#B4BED0] tabular-nums">{skippedCount}</p>
            </div>
          </div>

          {failedRows.length > 0 && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#FDA4AF]">
                Failed rows
              </p>
              <ul className="space-y-1.5 text-sm text-[#FDA4AF]">
                {failedRows.map((f) => (
                  <li key={f.item.id} className="flex items-center justify-between gap-3">
                    <span className="font-medium truncate">
                      {f.item.description} ({formatINR(f.item.amount)})
                    </span>
                    <span className="text-xs shrink-0">{f.error}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {failedRows.length > 0 && (
              <Button
                type="button"
                disabled={isImporting}
                onClick={handleRetryFailed}
                className="cursor-pointer font-semibold"
              >
                {isImporting ? 'Retrying...' : `Retry failed rows (${failedRows.length})`}
              </Button>
            )}
            <a
              href="#expenses"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[#C7D2FE] hover:bg-[#E0E7FF] px-4 text-sm font-semibold text-[#111425] transition-colors"
            >
              View transactions
            </a>
            <Button type="button" variant="outline" onClick={handleResetAll} className="cursor-pointer">
              Import another file
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
