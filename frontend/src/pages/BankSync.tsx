'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createTransaction, classifyTransaction } from '@/lib/api/transactions';
import { Button } from '@/components/button';
import { Label } from '@/components/label';
import { RefreshCw, Clipboard, CheckCircle2, ArrowRight, UploadCloud, FileSpreadsheet } from 'lucide-react';
import { toast } from 'sonner';

interface ParsedTransaction {
  id: string;
  date: string;
  description: string;
  category: string;
  type: 'income' | 'expense';
  amount: number;
  selected: boolean;
}

export default function BankSyncPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'sms' | 'csv'>('sms');
  const [smsText, setSmsText] = useState('');
  const [csvFileName, setCsvFileName] = useState('');
  const [parsedItems, setParsedItems] = useState<ParsedTransaction[]>([]);
  const [isAnalyzed, setIsAnalyzed] = useState(false);
  const [loadingClassification, setLoadingClassification] = useState(false);

  // Mutation for creating transactions
  const { mutateAsync: createTxMutate } = useMutation({
    mutationFn: createTransaction,
  });

  const fallbackClassify = (desc: string, type: 'income' | 'expense') => {
    let category = type === 'income' ? 'salary' : 'other';
    const lowerLine = desc.toLowerCase();
    
    if (lowerLine.includes('salary') || lowerLine.includes('payroll') || lowerLine.includes('stipend')) {
      category = 'salary';
    } else if (lowerLine.includes('freelance') || lowerLine.includes('gig') || lowerLine.includes('consulting')) {
      category = 'freelance';
    } else if (lowerLine.includes('rent') || lowerLine.includes('landlord') || lowerLine.includes('flat') || lowerLine.includes('housing') || lowerLine.includes('pg fee')) {
      category = 'housing';
    } else if (lowerLine.includes('dmart') || lowerLine.includes('grocery') || lowerLine.includes('supermarket') || lowerLine.includes('food') || lowerLine.includes('swiggy') || lowerLine.includes('zomato') || lowerLine.includes('restaurant') || lowerLine.includes('hotel') || lowerLine.includes('cafe')) {
      category = 'food';
    } else if (lowerLine.includes('amazon') || lowerLine.includes('flipkart') || lowerLine.includes('myntra') || lowerLine.includes('shopping') || lowerLine.includes('clothing') || lowerLine.includes('mall')) {
      category = 'shopping';
    } else if (lowerLine.includes('airtel') || lowerLine.includes('jio') || lowerLine.includes('bescom') || lowerLine.includes('electricity') || lowerLine.includes('broadband') || lowerLine.includes('bill') || lowerLine.includes('recharge') || lowerLine.includes('utilities')) {
      category = 'utilities';
    } else if (lowerLine.includes('uber') || lowerLine.includes('ola') || lowerLine.includes('metro') || lowerLine.includes('fuel') || lowerLine.includes('petrol') || lowerLine.includes('cab') || lowerLine.includes('auto') || lowerLine.includes('transportation') || lowerLine.includes('transport')) {
      category = 'transportation';
    } else if (lowerLine.includes('hospital') || lowerLine.includes('pharmacy') || lowerLine.includes('doctor') || lowerLine.includes('medical') || lowerLine.includes('health') || lowerLine.includes('lab') || lowerLine.includes('chemist') || lowerLine.includes('healthcare')) {
      category = 'healthcare';
    } else if (lowerLine.includes('movie') || lowerLine.includes('netflix') || lowerLine.includes('spotify') || lowerLine.includes('theater') || lowerLine.includes('pvr') || lowerLine.includes('game') || lowerLine.includes('entertainment')) {
      category = 'entertainment';
    } else if (lowerLine.includes('school') || lowerLine.includes('college') || lowerLine.includes('tuition') || lowerLine.includes('fee') || lowerLine.includes('education') || lowerLine.includes('book')) {
      category = 'education';
    } else if (lowerLine.includes('flight') || lowerLine.includes('train') || lowerLine.includes('irctc') || lowerLine.includes('trip') || lowerLine.includes('travel') || lowerLine.includes('vacation')) {
      category = 'travel';
    } else if (lowerLine.includes('invest') || lowerLine.includes('mutual fund') || lowerLine.includes('stock') || lowerLine.includes('share') || lowerLine.includes('zerodha') || lowerLine.includes('groww')) {
      category = 'investment';
    }
    return category;
  };

  // SMS Parser logic
  const handleAnalyze = async () => {
    if (!smsText.trim()) {
      toast.error('Please paste one or more SMS alerts first');
      return;
    }

    const lines = smsText.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    const tempResults: ParsedTransaction[] = [];
    setLoadingClassification(true);
    toast.loading('Classifying transactions semantically...', { id: 'sms-parse' });

    try {
      for (let index = 0; index < lines.length; index++) {
        const line = lines[index];
        // 1. Amount Extraction (e.g. Rs 500, Rs. 500, INR 500)
        let amount = 0;
        const amountRegex = /(?:Rs\.?|INR)\s*([0-9,]+(?:\.[0-9]{2})?)/i;
        const amountMatch = line.match(amountRegex);
        if (amountMatch) {
          amount = parseFloat(amountMatch[1].replace(/,/g, ''));
        } else {
          const altAmountMatch = line.match(/(?:debited|credited|spent|paid)\s+(?:by|for|with)?\s*([0-9,]+(?:\.[0-9]{2})?)/i);
          if (altAmountMatch) {
            amount = parseFloat(altAmountMatch[1].replace(/,/g, ''));
          }
        }

        if (amount <= 0) continue;

        // 2. Type (Debit vs Credit)
        let type: 'income' | 'expense' = 'expense';
        const debitKeywords = /debit|spent|spent\s+at|paid|charged|withdrawn|sent/i;
        const creditKeywords = /credit|received|added|deposited|credited|earned/i;
        
        if (creditKeywords.test(line) && !debitKeywords.test(line)) {
          type = 'income';
        }

        // 3. Merchant / Source Extraction
        let description = 'Bank Sync Alert';
        const merchantMatch = line.match(/(?:at|to|for|from|transfer to)\s+([A-Z0-9\s&]+?)(?:\s+on|\s+Ref|\s+UPI|\.|$)/i);
        if (merchantMatch) {
          description = merchantMatch[1].trim();
          description = description.replace(/(?:Ref|UPI|A\/c|Acct|No|using|card|wallet|on|date|via).*/i, '').trim();
        } else {
          const bankMatch = line.match(/(HDFC|SBI|ICICI|Axis|Paytm|GPay|PhonePe|Amazon)/i);
          if (bankMatch) {
            description = `${bankMatch[1]} Transaction`;
          }
        }
        
        if (description.length > 25) {
          description = description.substring(0, 25);
        }

        // 4. Date Extraction
        let dateStr = new Date().toISOString().split('T')[0];
        const dateMatch = line.match(/([0-9]{1,2})[-/]([0-9]{1,2})[-/]([0-9]{4})/);
        if (dateMatch) {
          const day = dateMatch[1].padStart(2, '0');
          const month = dateMatch[2].padStart(2, '0');
          const year = dateMatch[3];
          dateStr = `${year}-${month}-${day}`;
        } else {
          const altDateMatch = line.match(/([0-9]{4})[-/]([0-9]{1,2})[-/]([0-9]{1,2})/);
          if (altDateMatch) {
            dateStr = `${altDateMatch[1]}-${altDateMatch[2].padStart(2, '0')}-${altDateMatch[3].padStart(2, '0')}`;
          }
        }

        // 5. ML-powered Semantic Category Classification
        let category = type === 'income' ? 'salary' : 'other';
        try {
          const res = await classifyTransaction(description, type);
          category = res.category;
        } catch (_) {
          category = fallbackClassify(description, type);
        }

        tempResults.push({
          id: `sms-${index}-${Date.now()}`,
          date: dateStr,
          description,
          category,
          type,
          amount,
          selected: true
        });
      }

      if (tempResults.length === 0) {
        toast.warning('No valid transaction alerts found in pasted text', { id: 'sms-parse' });
      } else {
        setParsedItems(tempResults);
        setIsAnalyzed(true);
        toast.success(`Successfully parsed ${tempResults.length} transactions!`, { id: 'sms-parse' });
      }
    } catch (err: any) {
      toast.error(err.message || 'SMS parsing failed', { id: 'sms-parse' });
    } finally {
      setLoadingClassification(false);
    }
  };

  // CSV statement parser logic
  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFileName(file.name);

    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result as string;
      if (!text) return;

      const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
      if (lines.length <= 1) {
        toast.error('CSV statement seems empty or lacks a header row');
        return;
      }

      const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
      const dateIdx = headers.findIndex(h => h.includes('date') || h.includes('period'));
      const descIdx = headers.findIndex(h => h.includes('desc') || h.includes('merchant') || h.includes('particular') || h.includes('narrat') || h.includes('source'));
      const amtIdx = headers.findIndex(h => h.includes('amount') || h.includes('value') || h.includes('rs') || h.includes('rupees') || h.includes('spent'));
      const typeIdx = headers.findIndex(h => h.includes('type') || h.includes('debit') || h.includes('credit'));

      if (dateIdx === -1 || amtIdx === -1) {
        toast.error('CSV must contain at least "Date" and "Amount" columns');
        return;
      }

      const tempResults: ParsedTransaction[] = [];

      try {
        for (let i = 1; i < lines.length; i++) {
          const cols = lines[i].split(',').map(c => c.trim().replace(/^["']|["']$/g, ''));
          if (cols.length < Math.max(dateIdx, amtIdx) + 1) continue;

          const amount = parseFloat(cols[amtIdx].replace(/,/g, ''));
          if (isNaN(amount) || amount <= 0) continue;

          let dateStr = new Date().toISOString().split('T')[0];
          try {
            const rawDate = cols[dateIdx];
            const dateObj = new Date(rawDate);
            if (!isNaN(dateObj.getTime())) {
              dateStr = dateObj.toISOString().split('T')[0];
            }
          } catch (_) {}

          let description = descIdx !== -1 ? cols[descIdx] : 'CSV Transaction';
          if (!description) description = 'CSV Transaction';

          let type: 'income' | 'expense' = 'expense';
          if (typeIdx !== -1) {
            const rawType = cols[typeIdx].toLowerCase();
            if (rawType.includes('credit') || rawType.includes('cr') || rawType.includes('income') || rawType.includes('dep')) {
              type = 'income';
            }
          } else if (description.toLowerCase().includes('salary') || description.toLowerCase().includes('paycheck') || description.toLowerCase().includes('dividend')) {
            type = 'income';
          }

          // Local classification for instant loading
          const category = fallbackClassify(description, type);

          tempResults.push({
            id: `csv-${i}-${Date.now()}`,
            date: dateStr,
            description: description.substring(0, 25),
            category,
            type,
            amount,
            selected: true
          });
        }

        if (tempResults.length === 0) {
          toast.warning('No valid transaction rows found in CSV statement');
        } else {
          setParsedItems(tempResults);
          setIsAnalyzed(true);
          toast.success(`Successfully parsed ${tempResults.length} items from CSV statement!`);
        }
      } catch (err: any) {
        toast.error(err.message || 'Failed to parse CSV statement');
      }
    };
    reader.readAsText(file);
  };

  // Import selected transactions
  const handleImport = async () => {
    const itemsToImport = parsedItems.filter(item => item.selected);
    if (itemsToImport.length === 0) {
      toast.error('No transactions selected for import');
      return;
    }

    toast.loading(`Importing ${itemsToImport.length} transactions...`, { id: 'import-toast' });

    try {
      for (const item of itemsToImport) {
        await createTxMutate({
          description: item.description,
          amount: item.amount,
          type: item.type,
          category: item.category,
          date: new Date(item.date).toISOString(),
          notes: 'Imported via Bank & UPI Sync'
        });
      }

      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['incomes'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(`Successfully imported ${itemsToImport.length} transactions to MongoDB!`, { id: 'import-toast' });
      
      // Reset page
      setSmsText('');
      setCsvFileName('');
      setParsedItems([]);
      setIsAnalyzed(false);
    } catch (err: any) {
      toast.error(err.message || 'Import failed', { id: 'import-toast' });
    }
  };

  const toggleSelectAll = (checked: boolean) => {
    setParsedItems(prev => prev.map(item => ({ ...item, selected: checked })));
  };

  const updateItemField = (id: string, field: keyof ParsedTransaction, value: any) => {
    setParsedItems(prev => prev.map(item => {
      if (item.id === id) {
        return { ...item, [field]: value };
      }
      return item;
    }));
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight">Bank & UPI Sync</h1>
        <p className="text-sm text-slate-500 mt-1">Import transactions seamlessly from phone SMS alerts or bank statements.</p>
      </div>

      {/* Mode Tabs */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => {
            setActiveTab('sms');
            setIsAnalyzed(false);
            setParsedItems([]);
          }}
          className={`px-5 py-3 text-sm font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === 'sms'
              ? 'border-indigo-600 text-indigo-650'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          Paste SMS Alerts
        </button>
        <button
          onClick={() => {
            setActiveTab('csv');
            setIsAnalyzed(false);
            setParsedItems([]);
          }}
          className={`px-5 py-3 text-sm font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === 'csv'
              ? 'border-indigo-600 text-indigo-650'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          Upload CSV Statement
        </button>
      </div>

      {activeTab === 'sms' ? (
        <div className="space-y-6">
          {/* Guide Card */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <span>📱</span> How to parse phone SMS messages:
            </h2>
            <ol className="text-sm text-slate-600 space-y-2 pl-4 list-decimal font-medium">
              <li>Copy bank/UPI transaction SMS text from your phone (HDFC, SBI, PhonePe, Paytm, etc.).</li>
              <li>Paste them below — one per line.</li>
              <li>The system extracts details and queries the Generative AI (Gemini) endpoint for semantic categorization.</li>
            </ol>
          </div>

          {/* Input zone */}
          <div className="space-y-4">
            <div className="flex flex-col space-y-1.5">
              <Label htmlFor="sms-area" className="text-xs font-bold text-slate-400 uppercase tracking-wider">Paste SMS Alerts</Label>
              <textarea
                id="sms-area"
                value={smsText}
                onChange={(e) => setSmsText(e.target.value)}
                placeholder={`Example:
Debited: Rs. 450.00 from A/C ... on 22-07-2026 for Swiggy. UPI Ref 123456
Credited: Rs. 65000.00 to A/C ... on 01-07-2026 from TechCorp Salary.`}
                className="w-full bg-white border border-slate-200 rounded-2xl p-4 text-sm text-slate-800 outline-none h-44 font-mono leading-relaxed focus:border-indigo-500 transition-colors"
              />
            </div>
            <div className="flex justify-end">
              <button 
                onClick={handleAnalyze} 
                disabled={loadingClassification}
                className="px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition-all flex items-center gap-2 cursor-pointer shadow-sm disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${loadingClassification ? 'animate-spin' : ''}`} />
                <span>{loadingClassification ? 'Categorizing...' : 'Analyze SMS Messages'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Guide Card */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <span>📄</span> How to import CSV Statements:
            </h2>
            <ol className="text-sm text-slate-650 space-y-2 pl-4 list-decimal font-medium">
              <li>Export transaction list as a CSV file from your online bank portal or ledger.</li>
              <li>Upload it below. Ensure it contains at least a **Date** and **Amount** header column.</li>
              <li>Semantic matching will read details and auto-classify them.</li>
            </ol>
          </div>

          {/* Drag & Drop Upload Zone */}
          <div className="border-2 border-dashed border-slate-200 hover:border-indigo-400 transition-colors rounded-2xl p-8 text-center bg-slate-50/50 cursor-pointer relative">
            <input 
              type="file" 
              accept=".csv" 
              onChange={handleCsvUpload} 
              className="absolute inset-0 opacity-0 cursor-pointer" 
            />
            <UploadCloud className="h-10 w-10 text-slate-400 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-700">
              {csvFileName ? `Selected: ${csvFileName}` : 'Drag & drop bank statement CSV here, or click to browse'}
            </p>
            <p className="text-xs text-slate-450 mt-1">Accepts standard banking statements or simple sheets</p>
          </div>
        </div>
      )}

      {/* Analysis Preview Table */}
      {isAnalyzed && parsedItems.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden animate-zoom-in space-y-4 py-4">
          <div className="px-6 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-lg">Parsed Transactions Preview</h3>
              <p className="text-xs text-slate-400 mt-0.5">Review and adjust categories or names before importing.</p>
            </div>
            <button 
              onClick={handleImport} 
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-705 text-white text-sm font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
            >
              <CheckCircle2 className="h-4.5 w-4.5" />
              <span>Import Selected ({parsedItems.filter(i => i.selected).length})</span>
            </button>
          </div>

          <div className="overflow-x-auto border-t border-slate-100">
            <table className="w-full text-sm text-left text-slate-500">
              <thead className="text-xs text-slate-400 uppercase bg-slate-50 border-b border-slate-200">
                <tr>
                  <th scope="col" className="p-4 w-12 text-center">
                    <input
                      type="checkbox"
                      checked={parsedItems.every(i => i.selected)}
                      onChange={(e) => toggleSelectAll(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-200 text-indigo-600 focus:ring-indigo-500"
                    />
                  </th>
                  <th scope="col" className="px-4 py-3 font-bold text-slate-500">Date</th>
                  <th scope="col" className="px-4 py-3 font-bold text-slate-500">Type</th>
                  <th scope="col" className="px-4 py-3 font-bold text-slate-500">Merchant Name</th>
                  <th scope="col" className="px-4 py-3 font-bold text-slate-500">Category</th>
                  <th scope="col" className="px-4 py-3 font-bold text-slate-500">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {parsedItems.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="p-4 text-center">
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={(e) => updateItemField(item.id, 'selected', e.target.checked)}
                        className="h-4 w-4 rounded border-slate-200 text-indigo-600 focus:ring-indigo-500"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="date"
                        value={item.date}
                        onChange={(e) => updateItemField(item.id, 'date', e.target.value)}
                        className="bg-transparent border-none text-slate-800 text-sm font-semibold outline-none p-1 focus:ring-1 focus:ring-indigo-500 rounded"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={item.type}
                        onChange={(e) => {
                          const newType = e.target.value as 'income' | 'expense';
                          updateItemField(item.id, 'type', newType);
                          // Reset to default category for type
                          updateItemField(item.id, 'category', newType === 'income' ? 'salary' : 'other');
                        }}
                        className="bg-transparent border-none text-sm font-bold outline-none p-1 focus:ring-1 focus:ring-indigo-500 rounded"
                      >
                        <option value="expense" className="text-rose-600 font-semibold">Expense</option>
                        <option value="income" className="text-green-600 font-semibold">Income</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) => updateItemField(item.id, 'description', e.target.value)}
                        className="bg-transparent border-none text-slate-800 text-sm font-semibold outline-none w-full p-1 focus:ring-1 focus:ring-indigo-500 rounded"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={item.category}
                        onChange={(e) => updateItemField(item.id, 'category', e.target.value)}
                        className="bg-transparent border-none text-sm text-slate-700 outline-none p-1 focus:ring-1 focus:ring-indigo-500 rounded"
                      >
                        {item.type === 'income' ? (
                          <>
                            <option value="salary">Salary</option>
                            <option value="freelance">Freelance</option>
                            <option value="investment">Investment</option>
                            <option value="business">Business</option>
                            <option value="gift">Gift</option>
                            <option value="other">Other</option>
                          </>
                        ) : (
                          <>
                            <option value="food">Food</option>
                            <option value="housing">Housing</option>
                            <option value="utilities">Utilities</option>
                            <option value="healthcare">Healthcare</option>
                            <option value="transportation">Transportation</option>
                            <option value="entertainment">Entertainment</option>
                            <option value="shopping">Shopping</option>
                            <option value="education">Education</option>
                            <option value="travel">Travel</option>
                            <option value="other">Other</option>
                          </>
                        )}
                      </select>
                    </td>
                    <td className="px-4 py-3 font-black text-slate-850">
                      ₹{item.amount.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
