import { useState, useCallback, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import FileUpload from '@/components/data/FileUpload';
import DatabaseConnect from '@/components/data/DatabaseConnect';
import DataPreview from '@/components/data/DataPreview';
import OcrUpload from '@/components/data/OcrUpload';
import { DataSource } from '@/types';
import { api } from '@/services/api';
import { toast } from '@/components/ui/use-toast';
import { Database, Upload, Camera } from 'lucide-react';

export default function DataSources() {
  const [dataSources, setDataSources] = useState<DataSource[]>([]);
  const [previewData, setPreviewData] = useState<DataSource | null>(null);

  // 进入页面时加载后端已存在的数据源，避免刷新后列表为空
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const res = await api.datasources.list()
        if (!cancelled) setDataSources(res.items ?? [])
      } catch (err: any) {
        if (!cancelled) {
          toast({ title: '数据源列表加载失败', description: err.message, variant: 'destructive' })
        }
      }
    }
    load()
    return () => { cancelled = true }
  }, []);

  const handleUploadComplete = useCallback((ds: DataSource) => {
    setDataSources(prev => [...prev, ds]);
    setPreviewData(ds);
  }, []);

  const handleConnect = useCallback((ds: DataSource) => {
    setDataSources(prev => [...prev, ds]);
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">数据源管理</h1>
      <Tabs defaultValue="upload" className="space-y-4">
        <TabsList>
          <TabsTrigger value="upload" className="flex items-center gap-2">
            <Upload className="h-4 w-4" /> 文件上传
          </TabsTrigger>
          <TabsTrigger value="database" className="flex items-center gap-2">
            <Database className="h-4 w-4" /> 数据库连接
          </TabsTrigger>
          <TabsTrigger value="ocr" className="flex items-center gap-2">
            <Camera className="h-4 w-4" /> 截图识别
          </TabsTrigger>
        </TabsList>

        <TabsContent value="upload">
          <Card>
            <CardHeader><CardTitle>上传 CSV / Excel 文件</CardTitle></CardHeader>
            <CardContent>
              <FileUpload onUploadComplete={handleUploadComplete} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="database">
          <Card>
            <CardHeader><CardTitle>连接数据库</CardTitle></CardHeader>
            <CardContent>
              <DatabaseConnect onConnect={handleConnect} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ocr">
          <Card>
            <CardHeader><CardTitle>截图表格识别</CardTitle></CardHeader>
            <CardContent>
              <OcrUpload onOcrComplete={(result) => {
                const rowTotal = (result.tables ?? []).reduce(
                  (sum, t) => sum + (Array.isArray(t) ? t.length : 0),
                  0,
                )
                toast({
                  title: 'OCR 识别完成',
                  description: `识别到 ${result.tables?.length ?? 0} 个表格区域，共 ${rowTotal} 行`,
                })
              }} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {previewData && (
        <Card>
          <CardHeader><CardTitle>数据预览</CardTitle></CardHeader>
          <CardContent><DataPreview dataSourceId={previewData.id.toString()} /></CardContent>
        </Card>
      )}

      {dataSources.length > 0 && (
        <Card>
          <CardHeader><CardTitle>已导入数据源</CardTitle></CardHeader>
          <CardContent>
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-2">名称</th>
                    <th className="text-left p-2">类型</th>
                    <th className="text-left p-2">行数</th>
                    <th className="text-left p-2">列数</th>
                  </tr>
                </thead>
                <tbody>
                  {dataSources.map((ds) => (
                    <tr key={ds.id} className="border-b hover:bg-muted/50 cursor-pointer" onClick={() => setPreviewData(ds)}>
                      <td className="p-2">{ds.name}</td>
                      <td className="p-2">{ds.source_type}</td>
                      <td className="p-2">{ds.row_count}</td>
                      <td className="p-2">{ds.column_info?.length ?? 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
