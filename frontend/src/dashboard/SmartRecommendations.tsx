import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';

type SmartRecommendationsProps = {
  data?: {
    recommendations?: Array<{
      id: string;
      title: string;
      description: string;
      priority: 'high' | 'medium' | 'low';
    }>;
  } | null;
  onNavigate?: (tab: string) => void;
};

export const SmartRecommendations = ({ data, onNavigate }: SmartRecommendationsProps) => {
  const { recommendations = [] } = data || {};

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="h-8 w-8 bg-blue-100 text-blue-650 rounded flex items-center justify-center font-bold">
              <span className="text-xl">💡</span>
            </div>
            <h3>Smart Recommendations</h3>
          </div>
          <button 
            onClick={() => onNavigate?.('transactions')}
            className="text-sm text-indigo-650 hover:text-indigo-700 font-semibold cursor-pointer"
          >
            View All
          </button>
        </CardTitle>
        <CardDescription>
          Personalized tips to improve your financial health.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {recommendations.map((rec) => (
          <div key={rec.id} className="flex items-start space-x-3">
            <div className="flex-shrink-0 h-3 w-3 rounded-full">
              {rec.priority === 'high' && <span className="bg-red-500"></span>}
              {rec.priority === 'medium' && <span className="bg-yellow-500"></span>}
              {rec.priority === 'low' && <span className="bg-green-500"></span>}
            </div>
            <div>
              <h4 className="font-medium text-gray-900 dark:text-gray-100">{rec.title}</h4>
              <p className="text-sm text-gray-500">{rec.description}</p>
            </div>
          </div>
        ))}
        {!recommendations.length && (
          <p className="text-gray-500 text-center py-4">
            No recommendations at the moment. Keep tracking your expenses to get personalized insights!
          </p>
        )}
      </CardContent>
    </Card>
  );
};