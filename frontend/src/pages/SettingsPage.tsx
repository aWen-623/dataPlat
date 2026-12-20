import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import ModelManager from '@/components/models/ModelManager';
import ModelStatus from '@/components/models/ModelStatus';
import { api } from '@/services/api';
import { ModelInfo } from '@/types';
import { Server, Cpu, HardDrive } from 'lucide-react';

export default function SettingsPage() {
  const [ollamaStatus, setOllamaStatus] = useState<'online' | 'offline'>('offline');
  const [models, setModels] = useState<ModelInfo[]>([]);
  const fetchStatus = useCallback(async () => {
    try {
      const status = await api.models.status();
      setOllamaStatus(status.online ? 'online' : 'offline');
      setModels(status.models);
    } catch {
      setOllamaStatus('offline');
    }
  }, []);

  useEffect(() => { fetchStatus(); }, [fetchStatus]);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">系统设置</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Ollama 服务</CardTitle>
            <Server className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Badge variant={ollamaStatus === 'online' ? 'default' : 'destructive'}>
                {ollamaStatus === 'online' ? '运行中' : '离线'}
              </Badge>
              <Button variant="ghost" size="sm" onClick={fetchStatus}>刷新</Button>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">已加载模型</CardTitle>
            <Cpu className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{models.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">存储占用</CardTitle>
            <HardDrive className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {models.length} 个模型
            </div>
          </CardContent>
        </Card>
      </div>

      <ModelStatus />
      <ModelManager />
    </div>
  );
}
