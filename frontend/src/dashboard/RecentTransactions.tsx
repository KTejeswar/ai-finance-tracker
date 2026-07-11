import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/table';
import { Trash2, Edit2 } from 'lucide-react';
import { Button } from '@/components/button';
import { toast } from 'sonner';


type Transaction = {
  id: string;
  amount: number;
  category: string;
  description: string;
  date: string;
  type: 'income' | 'expense';
};

type RecentTransactionsProps = {
  data?: {
    recentTransactions?: Transaction[];
  } | null;
  onNavigate?: (tab: string) => void;
};

export const RecentTransactions = ({ data, onNavigate }: RecentTransactionsProps) => {
  const { recentTransactions = [] } = data || {};

  return (
    <Card className="w-full bg-white border border-slate-200 shadow-sm rounded-2xl">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="h-8 w-8 bg-indigo-50 text-indigo-650 rounded flex items-center justify-center font-bold">
              <span className="text-xl">💳</span>
            </div>
            <h3 className="text-slate-900 font-bold">Recent Transactions</h3>
          </div>
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => onNavigate?.('transactions')}
            className="cursor-pointer font-semibold border-slate-200 hover:bg-slate-50"
          >
            View All
          </Button>
        </CardTitle>
        <CardDescription className="text-slate-400 text-xs">
          Your latest financial activities.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!recentTransactions.length ? (
          <p className="text-gray-500 text-center py-4">
            No transactions yet. Start by adding your first transaction!
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-left font-bold text-slate-500">Date</TableHead>
                <TableHead className="text-left font-bold text-slate-500">Description</TableHead>
                <TableHead className="text-left font-bold text-slate-500">Category</TableHead>
                <TableHead className="text-left font-bold text-slate-500">Amount</TableHead>
                <TableHead className="text-left font-bold text-slate-500">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentTransactions.map((tx) => (
                <TableRow key={tx.id}>
                  <TableCell className="text-sm text-gray-500">
                    {new Date(tx.date).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="text-sm font-semibold text-gray-900">
                    {tx.description}
                  </TableCell>
                  <TableCell className="text-sm text-gray-500 capitalize">
                    {tx.category}
                  </TableCell>
                  <TableCell className={`text-sm font-bold ${
                    tx.type === 'income' ? 'text-green-600' : 'text-rose-600'
                  }`}>
                    {tx.type === 'income' ? `+₹${tx.amount.toLocaleString()}` : `-₹${tx.amount.toLocaleString()}`}
                  </TableCell>
                  <TableCell className="text-sm flex space-x-2">
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      aria-label="Edit transaction"
                      onClick={() => {
                        toast.info('Redirecting to Transactions to edit...');
                        onNavigate?.('transactions');
                      }}
                      className="cursor-pointer hover:bg-slate-100"
                    >
                      <Edit2 className="h-4 w-4 text-gray-500 hover:text-gray-650" />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      aria-label="Delete transaction"
                      onClick={() => {
                        toast.info('Redirecting to Transactions to delete...');
                        onNavigate?.('transactions');
                      }}
                      className="cursor-pointer hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4 text-gray-500 hover:text-rose-650" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
};