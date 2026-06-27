import { useEffect, useState, useMemo, useRef, useCallback } from "react";
import { useParams, Link } from "wouter";
import { 
  useGetWebsite, 
  useSaveWebsite, 
  useEditSection, 
  useGenerateImage, 
  useSearchUnsplash,
  getGetWebsiteQueryKey,
  WebsiteData,
  Page,
  Section,
  GlobalSettings
} from "@workspace/api-client-react";
import { useAuthToken } from "@/lib/auth";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { buildFullHtml } from "@/lib/renderSectionHtml";
import { Loader2, Monitor, Tablet, Smartphone, Save, Settings, ArrowLeft, Plus, Copy, Trash2, GripVertical, Sparkles, Image as ImageIcon, Send } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

function SortableSectionItem({ id, section, isActive, onClick, onDuplicate, onDelete }: any) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-2 p-3 border rounded-md cursor-pointer transition-colors ${isActive ? 'bg-primary/10 border-primary' : 'bg-card hover:border-border/80'}`}
      onClick={() => onClick(section)}
    >
      <div {...attributes} {...listeners} className="cursor-grab hover:text-primary text-muted-foreground p-1">
        <GripVertical className="w-4 h-4" />
      </div>
      <span className="flex-1 font-medium text-sm truncate">{section.type}</span>
      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); onDuplicate(section); }} title="Duplicate">
        <Copy className="w-3 h-3" />
      </Button>
      <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive hover:text-destructive hover:bg-destructive/10" onClick={(e) => { e.stopPropagation(); onDelete(section.id); }} title="Delete">
        <Trash2 className="w-3 h-3" />
      </Button>
    </div>
  );
}

export default function EditorPage() {
  const params = useParams();
  const id = params.websiteId;
  const token = useAuthToken();
  const queryClient = useQueryClient();

  const { data: website, isLoading } = useGetWebsite(id || "", { token }, {
    query: {
      enabled: !!id,
      queryKey: getGetWebsiteQueryKey(id || "", { token })
    }
  });

  const saveMutation = useSaveWebsite();
  const editSectionMutation = useEditSection();
  const generateImageMutation = useGenerateImage();
  
  const [data, setData] = useState<WebsiteData | null>(null);
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [aiPrompt, setAiPrompt] = useState("");
  const [sectionPrompt, setSectionPrompt] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [imagePrompt, setImagePrompt] = useState("");
  const [unsplashQuery, setUnsplashQuery] = useState("");

  const { data: unsplashData, refetch: searchUnsplash } = useSearchUnsplash(
    { query: unsplashQuery, per_page: 10, token },
    { query: { enabled: false } }
  );

  const initRef = useRef<string | null>(null);
  const lastSavedRef = useRef<WebsiteData | null>(null);

  useEffect(() => {
    if (website && initRef.current !== website.id) {
      initRef.current = website.id;
      setData(website.data);
      lastSavedRef.current = JSON.parse(JSON.stringify(website.data));
    }
  }, [website]);

  const saveChanges = useCallback(async (currentData: WebsiteData, auto = false) => {
    if (!id || !currentData) return;
    if (auto && JSON.stringify(currentData) === JSON.stringify(lastSavedRef.current)) return;
    
    if (!auto) setIsSaving(true);
    try {
      await saveMutation.mutateAsync({
        id,
        params: { token },
        data: { name: currentData.name, data: currentData }
      });
      lastSavedRef.current = JSON.parse(JSON.stringify(currentData));
      queryClient.setQueryData(getGetWebsiteQueryKey(id, { token }), (old: any) => 
        old ? { ...old, data: currentData, name: currentData.name } : old
      );
      if (!auto) toast({ title: "Website saved" });
    } catch (err) {
      toast({ title: "Failed to save", variant: "destructive" });
    } finally {
      if (!auto) setIsSaving(false);
    }
  }, [id, token, saveMutation, queryClient]);

  // Auto-save every 30s
  useEffect(() => {
    const timer = setInterval(() => {
      if (data) saveChanges(data, true);
    }, 30000);
    return () => clearInterval(timer);
  }, [data, saveChanges]);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  if (isLoading || !data) {
    return <div className="min-h-screen flex items-center justify-center bg-background"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  const activePage = data.pages[activePageIndex];
  const activeSection = activePage?.sections.find(s => s.id === activeSectionId);

  const updateData = (updater: (prev: WebsiteData) => WebsiteData) => {
    setData(prev => prev ? updater(prev) : prev);
  };

  const updateActiveSection = (updater: (section: Section) => Section) => {
    if (!activeSectionId) return;
    updateData(d => {
      const newPages = [...d.pages];
      const pageIdx = newPages.findIndex(p => p.id === activePage.id);
      const secIdx = newPages[pageIdx].sections.findIndex(s => s.id === activeSectionId);
      if (pageIdx > -1 && secIdx > -1) {
        newPages[pageIdx].sections[secIdx] = updater(newPages[pageIdx].sections[secIdx]);
      }
      return { ...d, pages: newPages };
    });
  };

  const handleDragEnd = (event: any) => {
    const { active, over } = event;
    if (active.id !== over.id) {
      updateData(d => {
        const newPages = [...d.pages];
        const pageIdx = activePageIndex;
        const oldIndex = newPages[pageIdx].sections.findIndex(s => s.id === active.id);
        const newIndex = newPages[pageIdx].sections.findIndex(s => s.id === over.id);
        newPages[pageIdx].sections = arrayMove(newPages[pageIdx].sections, oldIndex, newIndex);
        return { ...d, pages: newPages };
      });
    }
  };

  const addSection = (type: string) => {
    const newSection: Section = {
      id: `sec_${Date.now()}`,
      type,
      variant: 1,
      props: { title: `New ${type}`, description: "Edit me in the properties panel." }
    };
    updateData(d => {
      const newPages = [...d.pages];
      newPages[activePageIndex].sections.push(newSection);
      return { ...d, pages: newPages };
    });
    setActiveSectionId(newSection.id);
  };

  const duplicateSection = (section: Section) => {
    const newSection = { ...JSON.parse(JSON.stringify(section)), id: `sec_${Date.now()}` };
    updateData(d => {
      const newPages = [...d.pages];
      const idx = newPages[activePageIndex].sections.findIndex(s => s.id === section.id);
      newPages[activePageIndex].sections.splice(idx + 1, 0, newSection);
      return { ...d, pages: newPages };
    });
  };

  const deleteSection = (id: string) => {
    updateData(d => {
      const newPages = [...d.pages];
      newPages[activePageIndex].sections = newPages[activePageIndex].sections.filter(s => s.id !== id);
      return { ...d, pages: newPages };
    });
    if (activeSectionId === id) setActiveSectionId(null);
  };

  const handleAiEditSection = async () => {
    if (!activeSection || !sectionPrompt) return;
    try {
      const updatedSection = await editSectionMutation.mutateAsync({
        data: { section: activeSection, instruction: sectionPrompt }
      });
      updateActiveSection(() => updatedSection);
      setSectionPrompt("");
      toast({ title: "Section updated via AI" });
    } catch (e) {
      toast({ title: "Failed to apply AI edit", variant: "destructive" });
    }
  };

  const iframeSrcdoc = buildFullHtml(activePage?.sections || [], data.globalSettings);

  return (
    <div className="flex flex-col h-screen bg-background overflow-hidden">
      {/* Top Toolbar */}
      <header className="h-14 border-b bg-card flex items-center justify-between px-4 shrink-0">
        <div className="flex items-center gap-4">
          <Link href="/websites">
            <Button variant="ghost" size="icon"><ArrowLeft className="w-4 h-4" /></Button>
          </Link>
          <Input 
            value={data.name} 
            onChange={e => updateData(d => ({ ...d, name: e.target.value }))}
            className="w-64 font-medium border-transparent hover:border-input focus:border-input bg-transparent"
          />
        </div>
        
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-muted rounded-md p-1">
            <Button variant={viewport === "desktop" ? "secondary" : "ghost"} size="sm" className="h-7 px-2" onClick={() => setViewport("desktop")}>
              <Monitor className="w-4 h-4" />
            </Button>
            <Button variant={viewport === "tablet" ? "secondary" : "ghost"} size="sm" className="h-7 px-2" onClick={() => setViewport("tablet")}>
              <Tablet className="w-4 h-4" />
            </Button>
            <Button variant={viewport === "mobile" ? "secondary" : "ghost"} size="sm" className="h-7 px-2" onClick={() => setViewport("mobile")}>
              <Smartphone className="w-4 h-4" />
            </Button>
          </div>
          
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="gap-2"><Settings className="w-4 h-4" /> Global Settings</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Global Settings</DialogTitle></DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Primary Color</Label>
                    <div className="flex mt-1 gap-2">
                      <input type="color" value={data.globalSettings.primaryColor} onChange={e => updateData(d => ({ ...d, globalSettings: { ...d.globalSettings, primaryColor: e.target.value } }))} className="w-10 h-10 p-0 border-0" />
                      <Input value={data.globalSettings.primaryColor} onChange={e => updateData(d => ({ ...d, globalSettings: { ...d.globalSettings, primaryColor: e.target.value } }))} />
                    </div>
                  </div>
                  <div>
                    <Label>Secondary Color</Label>
                    <div className="flex mt-1 gap-2">
                      <input type="color" value={data.globalSettings.secondaryColor} onChange={e => updateData(d => ({ ...d, globalSettings: { ...d.globalSettings, secondaryColor: e.target.value } }))} className="w-10 h-10 p-0 border-0" />
                      <Input value={data.globalSettings.secondaryColor} onChange={e => updateData(d => ({ ...d, globalSettings: { ...d.globalSettings, secondaryColor: e.target.value } }))} />
                    </div>
                  </div>
                </div>
                <div>
                  <Label>Border Radius</Label>
                  <Select value={data.globalSettings.borderRadius} onValueChange={v => updateData(d => ({ ...d, globalSettings: { ...d.globalSettings, borderRadius: v } }))}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None (0px)</SelectItem>
                      <SelectItem value="sm">Small (4px)</SelectItem>
                      <SelectItem value="md">Medium (8px)</SelectItem>
                      <SelectItem value="lg">Large (16px)</SelectItem>
                      <SelectItem value="full">Full (Round)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Button Style</Label>
                  <Select value={data.globalSettings.buttonStyle} onValueChange={v => updateData(d => ({ ...d, globalSettings: { ...d.globalSettings, buttonStyle: v } }))}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sharp">Sharp</SelectItem>
                      <SelectItem value="rounded">Rounded</SelectItem>
                      <SelectItem value="pill">Pill</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <Button size="sm" onClick={() => saveChanges(data)} disabled={isSaving} className="gap-2 bg-primary">
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save
          </Button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Left Sidebar */}
        <div className="w-[260px] border-r bg-card flex flex-col shrink-0">
          <div className="p-4 border-b">
            <Label className="text-xs font-semibold uppercase text-muted-foreground mb-2 block">Pages</Label>
            <div className="flex flex-col gap-1">
              {data.pages.map((p, i) => (
                <button
                  key={p.id}
                  onClick={() => { setActivePageIndex(i); setActiveSectionId(null); }}
                  className={`text-left px-3 py-2 rounded-md text-sm font-medium transition-colors ${activePageIndex === i ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>
          
          <div className="p-4 flex-1 overflow-auto">
            <div className="flex items-center justify-between mb-3">
              <Label className="text-xs font-semibold uppercase text-muted-foreground">Sections</Label>
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-6 w-6"><Plus className="w-4 h-4" /></Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Add Section</DialogTitle></DialogHeader>
                  <div className="grid grid-cols-2 gap-2 mt-4">
                    {["Hero", "About", "Services", "Features", "Pricing", "FAQ", "Contact", "Gallery"].map(t => (
                      <Button key={t} variant="outline" className="justify-start" onClick={() => addSection(t)}>{t}</Button>
                    ))}
                  </div>
                </DialogContent>
              </Dialog>
            </div>
            
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={activePage.sections.map(s => s.id)} strategy={verticalListSortingStrategy}>
                <div className="flex flex-col gap-2">
                  {activePage.sections.map(section => (
                    <SortableSectionItem 
                      key={section.id} 
                      id={section.id} 
                      section={section} 
                      isActive={activeSectionId === section.id}
                      onClick={(s: Section) => setActiveSectionId(s.id)}
                      onDuplicate={duplicateSection}
                      onDelete={deleteSection}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
            
            {activePage.sections.length === 0 && (
              <div className="text-center py-8 text-muted-foreground text-sm">
                No sections yet. Add one to start building.
              </div>
            )}
          </div>
        </div>

        {/* Center Canvas */}
        <div className="flex-1 bg-muted/30 overflow-auto flex flex-col relative">
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 w-full max-w-xl">
            <div className="bg-background border shadow-xl rounded-full px-2 py-1 flex items-center">
              <Sparkles className="w-5 h-5 text-primary ml-2 shrink-0" />
              <Input 
                placeholder="Describe a change to apply to the whole page..." 
                className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 bg-transparent flex-1"
                value={aiPrompt}
                onChange={e => setAiPrompt(e.target.value)}
              />
              <Button size="icon" variant="ghost" className="rounded-full shrink-0 text-primary" onClick={() => toast({ title: "Coming soon", description: "Global AI page edits coming in v2" })}>
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>
          
          <div className="flex-1 p-8 flex justify-center items-start pt-20">
            <div 
              className="bg-white shadow-2xl rounded-md overflow-hidden transition-all duration-300"
              style={{ 
                width: viewport === "desktop" ? "100%" : viewport === "tablet" ? "768px" : "375px",
                maxWidth: viewport === "desktop" ? "1280px" : undefined,
                height: "800px" 
              }}
            >
              <iframe 
                srcDoc={iframeSrcdoc}
                className="w-full h-full border-0"
                title="Website Preview"
              />
            </div>
          </div>
        </div>

        {/* Right Panel */}
        <div className="w-[300px] border-l bg-card flex flex-col shrink-0">
          {!activeSection ? (
            <div className="p-6 text-center text-muted-foreground">
              Select a section to edit its properties
            </div>
          ) : (
            <Tabs defaultValue="properties" className="flex-1 flex flex-col">
              <TabsList className="w-full grid grid-cols-2 rounded-none border-b h-12 bg-transparent p-0">
                <TabsTrigger value="properties" className="data-[state=active]:bg-muted/50 data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none">Properties</TabsTrigger>
                <TabsTrigger value="images" className="data-[state=active]:bg-muted/50 data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none">Images</TabsTrigger>
              </TabsList>
              
              <TabsContent value="properties" className="flex-1 overflow-auto p-4 m-0">
                <div className="space-y-4">
                  <div className="bg-primary/5 border border-primary/20 rounded-lg p-3">
                    <Label className="text-xs font-semibold text-primary mb-2 flex items-center gap-1"><Sparkles className="w-3 h-3"/> AI Assistant</Label>
                    <div className="flex gap-2">
                      <Input 
                        placeholder="Make it more professional..." 
                        value={sectionPrompt}
                        onChange={e => setSectionPrompt(e.target.value)}
                        className="h-8 text-sm"
                      />
                      <Button size="icon" className="h-8 w-8 shrink-0" onClick={handleAiEditSection} disabled={editSectionMutation.isPending || !sectionPrompt}>
                        {editSectionMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                      </Button>
                    </div>
                  </div>

                  {Object.entries(activeSection.props).map(([key, value]) => {
                    if (typeof value === 'string') {
                      return (
                        <div key={key}>
                          <Label className="capitalize text-xs text-muted-foreground">{key}</Label>
                          {value.length > 50 ? (
                            <Textarea 
                              value={value} 
                              onChange={e => updateActiveSection(s => ({ ...s, props: { ...s.props, [key]: e.target.value } }))} 
                              className="mt-1" 
                            />
                          ) : (
                            <Input 
                              value={value} 
                              onChange={e => updateActiveSection(s => ({ ...s, props: { ...s.props, [key]: e.target.value } }))} 
                              className="mt-1" 
                            />
                          )}
                        </div>
                      );
                    }
                    if (Array.isArray(value)) {
                      return (
                        <div key={key} className="space-y-2">
                          <Label className="capitalize text-xs text-muted-foreground">{key}</Label>
                          {value.map((item: any, idx: number) => (
                            <div key={idx} className="p-3 border rounded-md bg-muted/30 space-y-2">
                              {Object.entries(item).map(([k, v]) => (
                                typeof v === 'string' && (
                                  <div key={k}>
                                    <Input 
                                      value={v} 
                                      onChange={e => {
                                        const newArr = [...value];
                                        newArr[idx] = { ...item, [k]: e.target.value };
                                        updateActiveSection(s => ({ ...s, props: { ...s.props, [key]: newArr } }));
                                      }} 
                                      className="h-8 text-sm" 
                                      placeholder={k}
                                    />
                                  </div>
                                )
                              ))}
                            </div>
                          ))}
                        </div>
                      );
                    }
                    return null;
                  })}
                </div>
              </TabsContent>

              <TabsContent value="images" className="flex-1 overflow-auto p-4 m-0 space-y-6">
                <div>
                  <Label className="mb-2 block">Generate Image (AI)</Label>
                  <div className="flex gap-2 mb-4">
                    <Input 
                      placeholder="A futuristic city..." 
                      value={imagePrompt}
                      onChange={e => setImagePrompt(e.target.value)}
                    />
                    <Button 
                      size="icon" 
                      onClick={async () => {
                        if (!imagePrompt) return;
                        try {
                          await generateImageMutation.mutateAsync({ data: { prompt: imagePrompt } });
                          toast({ title: "Image generated successfully" });
                          setImagePrompt("");
                        } catch (e) {
                          toast({ title: "Failed to generate", variant: "destructive" });
                        }
                      }}
                      disabled={generateImageMutation.isPending || !imagePrompt}
                    >
                      {generateImageMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    </Button>
                  </div>
                </div>

                <div className="border-t pt-4">
                  <Label className="mb-2 block">Search Unsplash</Label>
                  <div className="flex gap-2 mb-4">
                    <Input 
                      placeholder="Office workers..." 
                      value={unsplashQuery}
                      onChange={e => setUnsplashQuery(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && searchUnsplash()}
                    />
                    <Button size="icon" onClick={() => searchUnsplash()} variant="secondary">
                      <ImageIcon className="w-4 h-4" />
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {unsplashData?.results.map(img => (
                      <div key={img.id} className="relative aspect-square rounded-md overflow-hidden group cursor-pointer border hover:border-primary">
                        <img src={img.urls.small} alt={img.description || "Unsplash"} className="object-cover w-full h-full" />
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                          <Button size="sm" variant="secondary" className="h-7 text-xs" onClick={() => {
                            updateActiveSection(s => ({ ...s, props: { ...s.props, imageUrl: img.urls.regular } }));
                            toast({ title: "Image applied to section" });
                          }}>Use</Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          )}
        </div>
      </div>
    </div>
  );
}