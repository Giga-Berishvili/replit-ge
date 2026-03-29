import { AppLayout } from "@/components/layout/AppLayout";
import { PageTransition, Card, Badge } from "@/components/ui/design-system";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { useListConversations } from "@workspace/api-client-react";
import { Link } from "wouter";
import { MessageSquare, ChevronRight, Clock, UserCircle2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export default function Messages() {
  const { userProfile, isLoading: isAuthLoading } = useAuthGuard(true);
  const { data: convData, isLoading } = useListConversations({
    query: { enabled: !!userProfile }
  });

  if (isAuthLoading || isLoading) {
    return (
      <AppLayout>
        <div className="animate-pulse space-y-4 max-w-4xl mx-auto">
          <div className="h-10 w-48 bg-muted rounded-lg mb-8" />
          {[1, 2, 3].map(i => (
            <div key={i} className="h-24 bg-muted rounded-2xl" />
          ))}
        </div>
      </AppLayout>
    );
  }

  const isFarmer = userProfile?.role === "farmer";

  return (
    <AppLayout>
      <PageTransition className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">შეტყობინებები</h1>
          <p className="text-muted-foreground">კომუნიკაცია {isFarmer ? "მყიდველებთან" : "მომწოდებლებთან"}</p>
        </div>

        {!convData?.conversations.length ? (
          <Card className="p-16 text-center border-dashed">
            <MessageSquare className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
            <h3 className="text-xl font-bold mb-2">ჩატები არ არის</h3>
            <p className="text-muted-foreground mb-6">თქვენ ჯერ არ გაქვთ აქტიური მიმოწერა.</p>
          </Card>
        ) : (
          <div className="space-y-4">
            {convData.conversations.map((chat) => {
              const otherName = isFarmer ? chat.restaurantName : chat.farmerName;
              const otherUserId = isFarmer ? chat.restaurantId : chat.farmerId;
              return (
                <div key={chat.id} className="relative group">
                  <Link href={`/messages/${chat.id}`} className="block">
                    <Card className="p-4 flex items-center gap-5 hover:border-primary/50 transition-colors cursor-pointer">

                      <div className="w-14 h-14 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xl shrink-0">
                        {otherName?.charAt(0) || "U"}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start mb-1">
                          <h3 className="font-bold text-lg truncate pr-4">{otherName}</h3>
                          {chat.lastMessageAt && (
                            <span className="text-xs text-muted-foreground shrink-0 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatDistanceToNow(new Date(chat.lastMessageAt), { addSuffix: true })}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3">
                          {chat.listingName && (
                            <Badge variant="outline" className="shrink-0 text-[10px] px-1.5">{chat.listingName}</Badge>
                          )}
                          <p className="text-sm text-muted-foreground truncate">
                            {chat.lastMessage || "ახალი ჩატი"}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-muted-foreground group-hover:text-primary transition-colors">
                        <ChevronRight className="w-6 h-6" />
                      </div>
                    </Card>
                  </Link>

                  {/* Profile shortcut — click goes to profile, not chat */}
                  {otherUserId && (
                    <Link
                      href={`/users/${otherUserId}`}
                      onClick={(e: React.MouseEvent) => e.stopPropagation()}
                      className="absolute right-14 top-1/2 -translate-y-1/2 flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors px-2 py-1.5 rounded-lg hover:bg-muted z-10"
                      title={`${otherName}-ის პროფილი`}
                    >
                      <UserCircle2 className="w-4 h-4" />
                      <span className="hidden sm:inline font-medium">პროფილი</span>
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </PageTransition>
    </AppLayout>
  );
}
