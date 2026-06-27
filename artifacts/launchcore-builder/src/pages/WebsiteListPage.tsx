import { useListWebsites, useRemoveWebsite, getListWebsitesQueryKey } from "@workspace/api-client-react";
import { useAuthToken } from "@/lib/auth";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Loader2, Plus, Edit2, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "@/hooks/use-toast";

export default function WebsiteListPage() {
  const token = useAuthToken();
  const queryClient = useQueryClient();
  const { data: websites, isLoading } = useListWebsites(
    { token }, 
    { query: { queryKey: getListWebsitesQueryKey({ token }) } }
  );
  
  const removeMutation = useRemoveWebsite();

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this website?")) return;
    try {
      await removeMutation.mutateAsync({ id, params: { token } });
      queryClient.invalidateQueries({ queryKey: getListWebsitesQueryKey({ token }) });
      toast({ title: "Website deleted" });
    } catch (err) {
      toast({ title: "Failed to delete", variant: "destructive" });
    }
  };

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Your Websites</h1>
            <p className="text-muted-foreground mt-1">Manage your LaunchCore projects.</p>
          </div>
          <Link href="/">
            <Button className="gap-2"><Plus className="w-4 h-4" /> New Project</Button>
          </Link>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-muted-foreground" /></div>
        ) : !websites?.length ? (
          <div className="text-center py-24 border-2 border-dashed border-border rounded-lg bg-card/50">
            <h2 className="text-xl font-semibold mb-2">No websites found</h2>
            <p className="text-muted-foreground mb-6">Create your first AI-powered website to get started.</p>
            <Link href="/">
              <Button size="lg"><Plus className="w-4 h-4 mr-2" /> Start Wizard</Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {websites.map(site => (
              <Card key={site.id} className="flex flex-col hover:border-primary/50 transition-colors">
                <CardHeader>
                  <CardTitle>{site.name}</CardTitle>
                  <CardDescription>Created {format(new Date(site.createdAt), "MMM d, yyyy")}</CardDescription>
                </CardHeader>
                <div className="flex-1" />
                <CardFooter className="gap-2">
                  <Link href={`/editor/${site.id}`} className="flex-1">
                    <Button variant="secondary" className="w-full gap-2"><Edit2 className="w-4 h-4"/> Edit</Button>
                  </Link>
                  <Button variant="destructive" size="icon" onClick={() => handleDelete(site.id)}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}