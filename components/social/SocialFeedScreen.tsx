"use client";

import { HashtagText } from "@/components/social/HashtagText";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  BriefcaseBusiness,
  Camera,
  Check,
  Eye,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Menu,
  MessageCircle,
  MoreHorizontal,
  Plus,
  Play,
  Send,
  Share2,
  UserPlus,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";

import { useUserStore } from "@/stores/user-store";
import { UserRole } from "@/types/user.types";
import { profileService } from "@/http/services/profile.service";
import {
  SocialFeedItem,
  SocialGroup,
  SocialPost,
  SocialStory,
  StoryReactionType,
  SocialUser,
  socialService,
} from "@/http/services/social.service";
import { PostReactions } from "@/components/social/PostReactions";
import { CommentThread } from "@/components/social/CommentThread";
import { MobileMenuDrawer } from "@/components/social/MobileMenuDrawer";
import { MentionInput } from "@/components/social/MentionInput";
import { StoryCreator } from "@/components/social/StoryCreator";
import { HomeLocationLabel } from "@/components/social/HomeLocationLabel";

const backendUrl = String(
  process.env.NEXT_PUBLIC_BACKEND_URL || "https://api.roomkhoj.com",
).replace(/\/$/, "");

function media(value?: string | null) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^(https?:)?\/\//i.test(raw)) return raw.startsWith("//") ? `https:${raw}` : raw;
  if (/^(data:|blob:)/i.test(raw)) return raw;
  return `${backendUrl}${raw.startsWith("/") ? raw : `/${raw}`}`;
}

function streamVideoPoster(value?: string | null) {
  const resolved = media(value);
  if (!/\.m3u8(?:$|\?)/i.test(resolved)) return "";
  return resolved.replace(
    /\/manifest\/video\.m3u8(?:\?.*)?$/i,
    "/thumbnails/thumbnail.jpg?time=1s&height=720",
  );
}

function getPostItems(items: SocialFeedItem[]): Array<Extract<SocialFeedItem, { type: "POST" }>> {
  return (items || []).filter(
    (item): item is Extract<SocialFeedItem, { type: "POST" }> =>
      item.type === "POST" && Boolean(item.post),
  );
}

function getVideoItems(items: SocialFeedItem[]): Array<Extract<SocialFeedItem, { type: "POST" }>> {
  return getPostItems(items).filter((item) => item.post?.mediaTypes?.includes("VIDEO"));
}

function ago(value: string) {
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(value).getTime()) / 60000),
  );
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}d` : new Date(value).toLocaleDateString();
}

function Avatar({
  user,
  src,
  size = "md",
}: {
  user?: SocialUser | null;
  src?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const photo = media(src || user?.profilePhotoUrl);
  const dimensions =
    size === "lg" ? "h-14 w-14" : size === "sm" ? "h-8 w-8" : "h-10 w-10";
  const textSize = size === "lg" ? "text-[16px]" : size === "sm" ? "text-[10px]" : "text-[13px]";
  const [failed, setFailed] = useState(false);

  if (photo && !failed) {
    return (
      <img
        src={photo}
        alt={user?.name || "Profile"}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className={`${dimensions} shrink-0 rounded-full border border-slate-200 bg-slate-100 object-cover shadow-sm`}
      />
    );
  }
  return (
    <div
      className={`${dimensions} ${textSize} flex shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-200 font-bold text-slate-600 shadow-sm`}
    >
      {String(user?.name || "R").slice(0, 1).toUpperCase()}
    </div>
  );
}

function SocialHeader({
  visible,
  onMenu,
}: {
  visible: boolean;
  onMenu: () => void;
}) {
  return (
    <header
      className={`sticky top-0 z-[80] border-b border-slate-200 bg-white/95 backdrop-blur transition-transform duration-200 ease-out ${
        visible ? "translate-y-0" : "-translate-y-full"
      }`}
    >
      <div className="mx-auto flex h-[58px] max-w-[760px] items-center justify-end gap-2 px-3">
        <Link
          href="/notifications"
          aria-label="Notifications"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100"
        >
          <Bell className="h-5 w-5" />
        </Link>
        <button
          type="button"
          aria-label="Open menu"
          onClick={onMenu}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100"
        >
          <Menu className="h-6 w-6" />
        </button>
      </div>
    </header>
  );
}

export function SocialFeedScreen() {
  const router = useRouter();
  const { user, isLoaded } = useUserStore();

  const [items, setItems] = useState<SocialFeedItem[]>([]);
  const [videoItems, setVideoItems] = useState<SocialFeedItem[]>([]);
  const [stories, setStories] = useState<SocialStory[]>([]);
  const [groups, setGroups] = useState<SocialGroup[]>([]);
  const [requests, setRequests] = useState<Array<SocialUser & { requestedAt: string }>>([]);
  const [suggestions, setSuggestions] = useState<SocialUser[]>([]);
  const [friendOnboarding, setFriendOnboarding] = useState<{
    isNewUser: boolean;
    required: number;
    sent: number;
    remaining: number;
    complete: boolean;
    suggestions: SocialUser[];
  } | null>(null);
  const [onboardingBusyId, setOnboardingBusyId] = useState<string | null>(null);
  const [peopleBusyId, setPeopleBusyId] = useState<string | null>(null);
  const [sentRequestIds, setSentRequestIds] = useState<Set<string>>(() => new Set());
  const [myPhoto, setMyPhoto] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [nextReelsCursor, setNextReelsCursor] = useState<string | null>(null);

  const [text, setText] = useState("");
  const [mentionUserIds, setMentionUserIds] = useState<string[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [visibility, setVisibility] = useState<"PUBLIC" | "FRIENDS" | "GROUP">("PUBLIC");
  const [groupId, setGroupId] = useState("");
  const [posting, setPosting] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiTopic, setAiTopic] = useState("");

  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [activeStory, setActiveStory] = useState<SocialStory | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [headerVisible, setHeaderVisible] = useState(true);

  const lastScrollY = useRef(0);
  const postInput = useRef<HTMLInputElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);


  useEffect(() => {
    if (!user) return;
    let active = true;
    socialService.creatorAiSettings()
      .then((settings) => { if (active) setAiEnabled(Boolean(settings.enabled)); })
      .catch(() => { if (active) setAiEnabled(false); });
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    const handleScroll = () => {
      const y = Math.max(0, window.scrollY);
      const delta = y - lastScrollY.current;
      if (y < 20) setHeaderVisible(true);
      else if (delta > 8) setHeaderVisible(false);
      else if (delta < -6) setHeaderVisible(true);
      lastScrollY.current = y;
    };
    lastScrollY.current = window.scrollY;
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Critical path: only wait for the actual feed. Stories, groups, profile
      // data and suggestions are useful, but they must never block Home.
      const [feed, reels] = await Promise.all([
        socialService.feed(),
        socialService.reels(undefined, 8).catch(() => ({ items: [] as SocialFeedItem[], nextCursor: null })),
      ]);
      const feedPosts = getPostItems(feed.items || []);
      const feedVideos = getVideoItems(feed.items || []);
      const reelPosts = getVideoItems(reels.items || []);
      const allVideos = [...feedVideos, ...reelPosts];
      const uniqueVideos = [...new Map(allVideos.map((item) => [item.id, item])).values()];
      setItems(feedPosts.filter((item) => !item.post?.mediaTypes?.includes("VIDEO")));
      setVideoItems(uniqueVideos);
      setNextCursor(feed.nextCursor || null);
      setNextReelsCursor(reels.nextCursor || null);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Feed load failed");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSecondary = useCallback(async () => {
    if (!user) return;

    const [
      storyRows,
      friendRows,
      groupRows,
      socialPhoto,
      profile,
      rankedSuggestions,
      onboarding,
    ] = await Promise.all([
      socialService.stories().catch(() => []),
      socialService.friendRequests().catch(() => []),
      socialService.groups().catch(() => []),
      socialService
        .myProfilePhoto()
        .catch(() => ({ profilePhotoUrl: null, createdAt: null })),
      profileService.getProfile(String(user.id)).catch(() => null),
      socialService.friendSuggestions().catch(() => []),
      socialService.friendOnboarding().catch(() => null),
    ]);

    setStories(storyRows || []);
    setRequests(friendRows || []);
    setGroups(groupRows || []);
    setSuggestions(rankedSuggestions || []);
    setFriendOnboarding(onboarding);
    setMyPhoto(
      socialPhoto.profilePhotoUrl ||
        profile?.user?.profilePhotoUrl ||
        (user as any)?.profilePhotoUrl ||
        null,
    );
  }, [user]);

  useEffect(() => {
    let active = true;

    const boot = async () => {
      await load();
      if (active && user) void loadSecondary();
    };

    void boot();
    return () => {
      active = false;
    };
  }, [load, loadSecondary]);

  const loadMore = useCallback(async () => {
    if ((!nextCursor && !nextReelsCursor) || loadingMore) return;
    setLoadingMore(true);
    try {
      if (nextCursor) {
        // Keep loading every normal Facebook-style post before showing reels.
        const result = await socialService.feed(nextCursor);
        const pageItems = getPostItems(result.items || []);
        const pageVideos = getVideoItems(result.items || []);
        if (pageVideos.length) {
          setVideoItems((current) => {
            const byId = new Map(current.map((item) => [item.id, item]));
            for (const item of pageVideos) byId.set(item.id, item);
            return [...byId.values()];
          });
        }
        const pagePosts = pageItems.filter(
          (item) => !item.post?.mediaTypes?.includes("VIDEO"),
        );
        setItems((current) => {
          const byId = new Map(current.map((item) => [item.id, item]));
          for (const item of pagePosts) byId.set(item.id, item);
          return [...byId.values()];
        });
        setNextCursor(result.nextCursor || null);
      } else if (nextReelsCursor) {
        // Reels start only after the normal post feed is exhausted.
        const reels = await socialService.reels(nextReelsCursor, 8);
        const pageVideos = getVideoItems(reels.items || []);
        setVideoItems((current) => {
          const byId = new Map(current.map((item) => [item.id, item]));
          for (const item of pageVideos) byId.set(item.id, item);
          return [...byId.values()];
        });
        setNextReelsCursor(reels.nextCursor || null);
      }
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, nextCursor, nextReelsCursor]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadMore();
      },
      { rootMargin: "700px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [loadMore]);

  const previews = useMemo(
    () => files.map((file) => URL.createObjectURL(file)),
    [files],
  );

  useEffect(
    () => () => previews.forEach((url) => URL.revokeObjectURL(url)),
    [previews],
  );

  const generateAiText = async () => {
    if (!aiTopic.trim() || aiBusy) return;
    setAiBusy(true);
    try {
      const result = await socialService.generateCreatorPostText({ topic: aiTopic, language: "Nepali" });
      setText(result.text);
      toast.success(`AI पोस्ट तयार भयो · आज ${result.remaining} पटक बाँकी`);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "AI पोस्ट बनाउन सकिएन।");
    } finally { setAiBusy(false); }
  };

  const generateAiImage = async () => {
    if (!aiTopic.trim() || aiBusy) return;
    setAiBusy(true);
    try {
      const result = await socialService.generateCreatorPostImage(aiTopic);
      const binary = atob(result.imageBase64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
      const file = new File([bytes], `roomkhoj-ai-${Date.now()}.png`, { type: result.mimeType || "image/png" });
      setFiles((current) => [...current.filter((item) => item.type.startsWith("image/")), file].slice(0, 6));
      toast.success(`AI फोटो तयार भयो · आज ${result.remaining} पटक बाँकी`);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "AI फोटो बनाउन सकिएन।");
    } finally { setAiBusy(false); }
  };

  const publish = async () => {
    if ((!text.trim() && !files.length) || posting) return;
    if (visibility === "GROUP" && !groupId) {
      toast.info("पहिले group छान्नुहोस्।");
      return;
    }
    setPosting(true);
    try {
      await socialService.createPost({
        content: text,
        visibility,
        groupId: visibility === "GROUP" ? groupId : undefined,
        files,
        mentionUserIds,
      });
      setText("");
      setMentionUserIds([]);
      setFiles([]);
      toast.success("Post published");
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Post failed");
    } finally {
      setPosting(false);
    }
  };

  if (!isLoaded || loading) {
    return (
      <div className="min-h-screen bg-red-50/30">
        <SocialHeader visible={headerVisible} onMenu={() => setMenuOpen(true)} />
        <div className="flex min-h-[70vh] items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin" />
        </div>
      </div>
    );
  }

  const people = user ? [...requests, ...suggestions].filter(
    (person, index, list) => list.findIndex((candidate) => candidate.id === person.id) === index,
  ) : [];

  const renderFeedPost = (item: SocialFeedItem, section: "post" | "video") => {
    if (item.type !== "POST" || !item.post) return null;
    const post = item.post;
    return (
      <PostCard
        key={`${section}-${item.id}`}
        post={post}
        currentUserId={String(user?.id || "")}
        currentUserPhotoUrl={myPhoto}
        isAdmin={user?.role === UserRole.ADMIN}
        commentsOpen={Boolean(openComments[post.id])}
        onToggleComments={() =>
          setOpenComments((current) => ({ ...current, [post.id]: !current[post.id] }))
        }
        onShare={async () => {
          if (!user) {
            window.dispatchEvent(new Event("roomkhoj:open-login"));
            return;
          }
          const url = `${window.location.origin}/feed?post=${post.id}`;
          const native = typeof navigator.share === "function";
          if (native) await navigator.share({ title: "RoomKhoj post", url });
          else {
            await navigator.clipboard.writeText(url);
            toast.success("Post link copied");
          }
          await socialService.registerShare(post.id, native ? "native" : "copy-link");
        }}
        onChanged={load}
      />
    );
  };

  return (
    <div className="min-h-screen bg-red-50/30 font-sans text-slate-950 antialiased">
      <SocialHeader visible={headerVisible} onMenu={() => setMenuOpen(true)} />
      <MobileMenuDrawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        userName={user?.name || "RoomKhoj"}
      />

      <main className="mx-auto max-w-[760px] space-y-[6px] pb-24 sm:px-3">
        {user && friendOnboarding?.isNewUser &&
          !friendOnboarding.complete &&
          friendOnboarding.remaining > 0 && (
            <NewUserFriendOnboarding
              data={friendOnboarding}
              busyId={onboardingBusyId}
              onAdd={async (person) => {
                try {
                  setOnboardingBusyId(person.id);
                  await socialService.sendFriendRequest(person.id);

                  setFriendOnboarding((current) => {
                    if (!current) return current;
                    const sent = Math.min(
                      current.required,
                      current.sent + 1,
                    );
                    const remaining = Math.max(
                      0,
                      current.required - sent,
                    );
                    return {
                      ...current,
                      sent,
                      remaining,
                      complete: remaining === 0,
                      suggestions:
                        current.suggestions.filter(
                          (item) =>
                            item.id !== person.id,
                        ),
                    };
                  });

                  setSuggestions((current) =>
                    current.filter(
                      (item) =>
                        item.id !== person.id,
                    ),
                  );

                  if (
                    friendOnboarding.remaining <= 1
                  ) {
                    toast.success(
                      "5 friend requests पूरा भयो। अब feed खुल्यो।",
                    );
                  }
                } catch (error: any) {
                  toast.error(
                    error?.response?.data?.message ||
                      "Friend request पठाउन सकिएन।",
                  );
                } finally {
                  setOnboardingBusyId(null);
                }
              }}
            />
          )}

        <HomeLocationLabel />

        {user && <Composer
          userId={String(user.id)}
          userName={user?.name || "RoomKhoj"}
          myPhoto={myPhoto}
          text={text}
          setText={setText}
          setMentionUserIds={setMentionUserIds}
          files={files}
          setFiles={setFiles}
          previews={previews}
          visibility={visibility}
          setVisibility={setVisibility}
          groupId={groupId}
          setGroupId={setGroupId}
          groups={groups}
          posting={posting}
          onPublish={publish}
          postInput={postInput}
          aiEnabled={aiEnabled}
          aiBusy={aiBusy}
          aiTopic={aiTopic}
          setAiTopic={setAiTopic}
          onGenerateAiText={generateAiText}
          onGenerateAiImage={generateAiImage}
        />}

        <StoryCarousel
          stories={stories}
          userName={user?.name || "RoomKhoj"}
          myPhoto={myPhoto}
          onOpen={async (story) => {
            setActiveStory(story);
            await socialService.viewStory(story.id).catch(() => undefined);
          }}
          onCreated={async ({
            file,
            caption,
            musicTrackId,
            musicAutoSelected,
          }) => {
            if (!user) {
              window.dispatchEvent(new Event("roomkhoj:open-login"));
              return;
            }
            const created = await socialService.createStory({
              file,
              caption,
              visibility: "PUBLIC",
              musicTrackId,
              musicAutoSelected,
            });

            setStories(await socialService.stories());

            if (musicTrackId && !created?.music) {
              toast.info(
                "Story post भयो, तर music provider उपलब्ध नभएकाले music जोडिएन।",
              );
            } else {
              toast.success(
                created?.music
                  ? "Story added with music for 24 hours"
                  : "Story added for 24 hours",
              );
            }
          }}
        />

        {people.length > 0 && (
          <PeopleStrip
            people={people.slice(0, 10)}
            requestIds={new Set(requests.map((item) => item.id))}
            sentRequestIds={sentRequestIds}
            busyId={peopleBusyId}
            onConfirm={async (id) => {
              if (peopleBusyId) return;
              try {
                setPeopleBusyId(id);
                await socialService.acceptFriendRequest(id);
                setRequests((current) => current.filter((item) => item.id !== id));
                setSuggestions((current) => current.filter((item) => item.id !== id));
                toast.success("Friend request accepted");
              } catch (error: any) {
                toast.error(
                  error?.response?.data?.message ||
                    "Friend request accept गर्न सकिएन।",
                );
              } finally {
                setPeopleBusyId(null);
              }
            }}
            onAdd={async (id) => {
              if (peopleBusyId || sentRequestIds.has(id)) return;
              try {
                setPeopleBusyId(id);
                const result = await socialService.sendFriendRequest(id);

                if (String(result?.status || "") === "FRIENDS") {
                  setSuggestions((current) =>
                    current.filter((item) => item.id !== id),
                  );
                  toast.success("अब तपाईंहरू friends हुनुहुन्छ।");
                  return;
                }

                setSentRequestIds((current) => {
                  const next = new Set(current);
                  next.add(id);
                  return next;
                });
                toast.success("Friend request पठाइयो।");
              } catch (error: any) {
                toast.error(
                  error?.response?.data?.message ||
                    "Friend request पठाउन सकिएन।",
                );
              } finally {
                setPeopleBusyId(null);
              }
            }}
          />
        )}

        {items.map((item) => renderFeedPost(item, "post"))}

        {!nextCursor && videoItems.length > 0 && (
          <section className="space-y-2 pt-3">
            <div className="flex items-center justify-between px-1">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">भिडियोहरू</h2>
                <p className="text-xs text-slate-500">पोस्टहरू सकिएपछि भिडियोहरू यहाँबाट हेर्नुहोस्।</p>
              </div>
              <Link href="/reels" className="rounded-full bg-slate-900 px-3 py-1.5 text-xs font-bold text-white">सबै भिडियो</Link>
            </div>
            {videoItems.map((item) => renderFeedPost(item, "video"))}
          </section>
        )}

        <div ref={sentinel} className="flex h-14 items-center justify-center">
          {loadingMore && <Loader2 className="h-5 w-5 animate-spin" />}
        </div>
      </main>

      {activeStory && (
        <StoryViewer
          story={activeStory}
          own={Boolean(user && activeStory.author.id === user.id)}
          onClose={() => setActiveStory(null)}
          onDelete={async () => {
            await socialService.deleteStory(activeStory.id);
            setStories((current) => current.filter((story) => story.id !== activeStory.id));
            setActiveStory(null);
          }}
        />
      )}
    </div>
  );
}

function NewUserFriendOnboarding({
  data,
  busyId,
  onAdd,
}: {
  data: {
    required: number;
    sent: number;
    remaining: number;
    suggestions: SocialUser[];
  };
  busyId: string | null;
  onAdd: (person: SocialUser) => void | Promise<void>;
}) {
  return (
    <section className="border-y border-primary/20 bg-white p-4 shadow-sm sm:rounded-xl sm:border">
      <div className="rounded-2xl bg-primary/5 p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <UserPlus className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-black text-slate-950">
              Start by connecting with 5 people
            </h2>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    (data.sent / Math.max(1, data.required)) *
                      100,
                  )}%`,
                }}
              />
            </div>
            <p className="mt-1 text-xs font-bold text-primary">
              {data.sent}/{data.required} requests sent · {data.remaining} remaining
            </p>
          </div>
        </div>
      </div>

      <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {data.suggestions.map((person) => (
          <div
            key={person.id}
            className="w-[158px] shrink-0 rounded-2xl border border-slate-200 p-3 text-center"
          >
            <div className="mx-auto w-fit">
              <Avatar user={person} size="lg" />
            </div>
            <Link
              href={`/people/${person.id}`}
              className="mt-2 block truncate text-sm font-bold"
            >
              {person.name}
            </Link>
            <p className="mt-0.5 truncate text-[11px] text-slate-500">
              {person.reason ||
                person.location ||
                "Suggested for you"}
            </p>
            <button
              type="button"
              disabled={busyId === person.id}
              onClick={() => void onAdd(person)}
              className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg bg-primary py-2 text-xs font-bold text-primary-foreground disabled:opacity-50"
            >
              {busyId === person.id ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              Add friend
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

function StoryCarousel({
  stories,
  userName,
  myPhoto,
  onOpen,
  onCreated,
}: {
  stories: SocialStory[];
  userName: string;
  myPhoto: string | null;
  onOpen: (story: SocialStory) => void | Promise<void>;
  onCreated: (payload: {
    file: File;
    caption?: string;
    musicTrackId?: string;
    musicAutoSelected?: boolean;
  }) => void | Promise<void>;
}) {
  return (
    <section className="border-y bg-white px-2 py-2.5 shadow-sm sm:rounded-xl sm:border">
      <div className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <StoryCreator
          userName={userName}
          myPhoto={myPhoto}
          onCreated={onCreated}
        />
        {stories.map((story) => (
          <button
            key={story.id}
            onClick={() => void onOpen(story)}
            className="relative h-[164px] w-[104px] shrink-0 overflow-hidden rounded-xl bg-slate-900 shadow-sm"
          >
            {story.mediaType === "VIDEO" ? (
              <video src={media(story.mediaUrl)} muted preload="none" className="h-full w-full object-cover opacity-85" />
            ) : (
              <img src={media(story.mediaUrl)} alt="Story" loading="lazy" decoding="async" className="h-full w-full object-cover" />
            )}
            <div className="absolute left-2 top-2 rounded-full border-[3px] border-red-600 bg-white p-[1px]">
              <Avatar user={story.author} size="sm" />
            </div>
            <span className="absolute bottom-2 left-2 right-2 line-clamp-2 text-left text-[12px] font-bold text-white drop-shadow">
              {story.author.name}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

function Composer({
  userId,
  userName,
  myPhoto,
  text,
  setText,
  setMentionUserIds,
  files,
  setFiles,
  previews,
  visibility,
  setVisibility,
  groupId,
  setGroupId,
  groups,
  posting,
  onPublish,
  postInput,
  aiEnabled,
  aiBusy,
  aiTopic,
  setAiTopic,
  onGenerateAiText,
  onGenerateAiImage,
}: {
  userId: string;
  userName: string;
  myPhoto: string | null;
  text: string;
  setText: (value: string) => void;
  setMentionUserIds: (ids: string[]) => void;
  files: File[];
  setFiles: (files: File[]) => void;
  previews: string[];
  visibility: "PUBLIC" | "FRIENDS" | "GROUP";
  setVisibility: (value: "PUBLIC" | "FRIENDS" | "GROUP") => void;
  groupId: string;
  setGroupId: (value: string) => void;
  groups: SocialGroup[];
  posting: boolean;
  onPublish: () => void | Promise<void>;
  postInput: React.RefObject<HTMLInputElement | null>;
  aiEnabled: boolean;
  aiBusy: boolean;
  aiTopic: string;
  setAiTopic: (value: string) => void;
  onGenerateAiText: () => void | Promise<void>;
  onGenerateAiImage: () => void | Promise<void>;
}) {
  return (
    <section id="feed-composer" className="scroll-mt-20 border-y bg-white p-3 shadow-sm sm:rounded-xl sm:border">
      <div className="flex items-center gap-2.5">
        <Link href={`/people/${userId}`} className="relative shrink-0" aria-label="Open my profile">
          <Avatar user={{ id: userId, name: userName }} src={myPhoto} />
        </Link>
        <MentionInput
          userId={userId}
          value={text}
          onChange={setText}
          onMentionIdsChange={setMentionUserIds}
          placeholder="What's on your mind?"
          className="min-w-0 w-full rounded-full bg-slate-100 px-4 py-2.5 text-[16px] outline-none placeholder:text-slate-500"
          maxLength={3000}
        />
      </div>
      {aiEnabled && (
        <div className="mt-3 rounded-xl border border-violet-200 bg-violet-50 p-3">
          <div className="mb-2 text-sm font-bold text-violet-900">✨ AI पोस्ट र फोटो बनाउनुहोस्</div>
          <input value={aiTopic} onChange={(event) => setAiTopic(event.target.value)} maxLength={500} placeholder="पोस्टको विषय लेख्नुहोस्…" className="w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-sm outline-none" />
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" disabled={aiBusy || aiTopic.trim().length < 3} onClick={onGenerateAiText} className="rounded-lg bg-violet-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">{aiBusy ? "बनाउँदै…" : "AI पोस्ट लेख्नुहोस्"}</button>
            <button type="button" disabled={aiBusy || aiTopic.trim().length < 5 || files.length >= 6} onClick={onGenerateAiImage} className="rounded-lg border border-violet-300 bg-white px-3 py-2 text-xs font-bold text-violet-800 disabled:opacity-40">AI फोटो बनाउनुहोस्</button>
          </div>
          <p className="mt-2 text-[11px] text-violet-800">AI सामग्री पोस्ट गर्नुअघि जाँच्नुहोस्। AI फोटो तयार भएपछि सामान्य फोटो जस्तै Preview गरेर पोस्ट गर्न सकिन्छ।</p>
        </div>
      )}
      {previews.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-1 overflow-hidden rounded-xl">
          {previews.slice(0, 4).map((url, index) =>
            files[index]?.type.startsWith("video/") ? (
              <video key={url} src={url} controls className="max-h-72 w-full object-cover" />
            ) : (
              <img key={url} src={url} alt="Preview" className="max-h-72 w-full object-cover" />
            ),
          )}
        </div>
      )}

      <div className="mt-3 flex items-center gap-2 border-t pt-2">
        <button
          onClick={() => postInput.current?.click()}
          className="flex items-center gap-1.5 rounded-lg px-2 py-2 text-[14px] font-semibold text-slate-600 hover:bg-slate-100"
        >
          <ImageIcon className="h-5 w-5 text-green-600" /> Photo/video
        </button>
        <input
          ref={postInput}
          type="file"
          multiple
          accept="image/*,video/*"
          className="hidden"
          onChange={(event) => setFiles(Array.from(event.target.files || []).slice(0, 6))}
        />

        <select
          value={visibility === "GROUP" ? `GROUP:${groupId}` : visibility}
          onChange={(event) => {
            const value = event.target.value;
            if (value.startsWith("GROUP:")) {
              setVisibility("GROUP");
              setGroupId(value.slice(6));
            } else {
              setVisibility(value as "PUBLIC" | "FRIENDS");
              setGroupId("");
            }
          }}
          className="min-w-0 rounded-lg border border-slate-200 bg-white px-2 py-2 text-[13px] font-semibold"
        >
          <option value="PUBLIC">Public</option>
          <option value="FRIENDS">Friends</option>
          {groups
            .filter((group) => group.membership === "ACTIVE")
            .map((group) => (
              <option key={group.id} value={`GROUP:${group.id}`}>Group: {group.name}</option>
            ))}
        </select>

        <button
          onClick={() => void onPublish()}
          disabled={posting || (!text.trim() && !files.length)}
          className="ml-auto rounded-lg bg-red-600 px-4 py-2 text-[14px] font-bold text-white disabled:opacity-40"
        >
          {posting ? "Posting…" : "Post"}
        </button>
      </div>
    </section>
  );
}

function PostCard({
  post,
  currentUserId,
  currentUserPhotoUrl,
  isAdmin,
  commentsOpen,
  onToggleComments,
  onShare,
  onChanged,
}: {
  post: SocialPost;
  currentUserId: string;
  currentUserPhotoUrl?: string | null;
  isAdmin: boolean;
  commentsOpen: boolean;
  onToggleComments: () => void;
  onShare: () => void | Promise<void>;
  onChanged: () => void | Promise<void>;
}) {
  const [postMenu, setPostMenu] = useState(false);
  const own = post.author.id === currentUserId;

  return (
    <article className="overflow-hidden border-y bg-white font-sans text-slate-950 shadow-sm sm:rounded-xl sm:border">
      <header className="relative flex items-center gap-2.5 px-3 pb-2 pt-3">
        <Link
          href={`/people/${post.author.id}`}
          className="relative shrink-0"
          aria-label={`Open ${post.author.name} profile`}
        >
          <Avatar user={post.author} />
        </Link>
        <div className="min-w-0 flex-1">
          <Link href={`/people/${post.author.id}`} className="block truncate text-[15px] font-semibold leading-tight">
            {post.author.name}
          </Link>
          <div className="mt-0.5 text-[12px] font-medium leading-tight text-slate-500">
            {ago(post.createdAt)} · {post.visibility === "FRIENDS" ? "Friends" : post.visibility === "GROUP" ? "Group" : "Public"}
          </div>
        </div>
        <button onClick={() => setPostMenu((value) => !value)} className="rounded-full p-2 hover:bg-slate-100">
          <MoreHorizontal className="h-5 w-5" />
        </button>
        {postMenu && (
          <div className="absolute right-3 top-12 z-30 w-48 rounded-xl border bg-white p-1 shadow-xl">
            {own ? (
              <>
                <ActionButton label="Edit post" onClick={async () => {
                  const value = window.prompt("Edit post", post.content || "");
                  if (value === null) return;
                  await socialService.updatePost(post.id, { content: value });
                  setPostMenu(false);
                  await onChanged();
                }} />
                <ActionButton danger label="Delete post" onClick={async () => {
                  if (!window.confirm("Delete this post?")) return;
                  await socialService.deletePost(post.id);
                  await onChanged();
                }} />
              </>
            ) : (
              <>
                {isAdmin && (
                  <ActionButton danger label="Delete post" onClick={async () => {
                    if (!window.confirm("Delete this post as admin?")) return;
                    await socialService.deletePost(post.id);
                    setPostMenu(false);
                    await onChanged();
                  }} />
                )}
                {!isAdmin && (
                  <>
                    <ActionButton label="Mute user" onClick={async () => {
                      await socialService.updateRelation(post.author.id, { muted: true });
                      await onChanged();
                    }} />
                    <ActionButton danger label="Block user" onClick={async () => {
                      if (!window.confirm(`Block ${post.author.name}?`)) return;
                      await socialService.updateRelation(post.author.id, { blocked: true });
                      await onChanged();
                    }} />
                  </>
                )}
                <ActionButton danger label="Report post" onClick={async () => {
                  const reason = window.prompt("Why are you reporting this post?");
                  if (!reason?.trim()) return;
                  await socialService.report({ targetType: "POST", targetId: post.id, reason: reason.trim() });
                  toast.success("Report submitted");
                }} />
              </>
            )}
          </div>
        )}
      </header>

      {post.content && (
        <p className="whitespace-pre-wrap px-3 pb-3 text-[16px] font-normal leading-[1.35] text-slate-950">
          <HashtagText text={post.content} />
        </p>
      )}

      <PostMedia post={post} />

      <PostReactions
        postId={post.id}
        currentUserId={currentUserId}
        initialLikeCount={post.likeCount}
        initialLiked={post.likedByMe}
        commentCount={post.commentCount}
        shareCount={post.shareCount}
        onToggleComments={onToggleComments}
        onShare={onShare}
      />

      {commentsOpen && (
        <CommentThread
          postId={post.id}
          currentUserId={currentUserId}
          currentUserPhotoUrl={currentUserPhotoUrl}
        />
      )}
    </article>
  );
}


function PostMedia({ post }: { post: SocialPost }) {
  const [active, setActive] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const allImages = post.mediaUrls.length > 1 && post.mediaTypes.every((type) => type === "IMAGE");

  if (!post.mediaUrls.length) return null;

  if (!allImages) {
    return (
      <div className={post.mediaUrls.length > 1 ? "grid grid-cols-2 gap-0.5" : ""}>
        {post.mediaUrls.slice(0, 4).map((url, index) =>
          post.mediaTypes[index] === "VIDEO" ? (
            <Link
              key={`${post.id}-${index}`}
              href={`/reels?post=${encodeURIComponent(post.id)}&media=${index}`}
              aria-label="Watch this video in Reels"
              className="group relative block aspect-[4/5] w-full overflow-hidden bg-black"
            >
              <video src={media(url)} poster={streamVideoPoster(url) || undefined} muted playsInline preload="metadata" tabIndex={-1} aria-hidden="true" className="pointer-events-none h-full w-full object-cover" />
              <span className="absolute inset-0 flex items-center justify-center bg-black/10 transition group-hover:bg-black/25">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-black/55 text-white shadow-lg ring-1 ring-white/50"><Play className="ml-1 h-7 w-7 fill-current" /></span>
              </span>
              <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-bold text-white">Watch in Reels</span>
            </Link>
          ) : (
            <img key={url} src={media(url)} alt="Post" loading="lazy" decoding="async" className="max-h-[760px] w-full bg-black object-contain" />
          ),
        )}
      </div>
    );
  }

  return (
    <div className="relative bg-black">
      <div
        ref={scroller}
        onScroll={(event) => {
          const el = event.currentTarget;
          const width = el.clientWidth || 1;
          setActive(Math.max(0, Math.min(post.mediaUrls.length - 1, Math.round(el.scrollLeft / width))));
        }}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {post.mediaUrls.map((url, index) => (
          <div key={`${url}-${index}`} className="w-full shrink-0 snap-center">
            <img src={media(url)} alt={`Post photo ${index + 1}`} loading="lazy" decoding="async" className="max-h-[760px] w-full object-contain" />
          </div>
        ))}
      </div>
      <div className="absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-bold text-white">
        {active + 1}/{post.mediaUrls.length}
      </div>
      <div className="pointer-events-none absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
        {post.mediaUrls.map((_, index) => (
          <span key={index} className={`h-1.5 w-1.5 rounded-full ${index === active ? "bg-white" : "bg-white/45"}`} />
        ))}
      </div>
    </div>
  );
}

function PeopleStrip({
  people,
  requestIds,
  sentRequestIds,
  busyId,
  onConfirm,
  onAdd,
}: {
  people: SocialUser[];
  requestIds: Set<string>;
  sentRequestIds: Set<string>;
  busyId: string | null;
  onConfirm: (id: string) => void | Promise<void>;
  onAdd: (id: string) => void | Promise<void>;
}) {
  const router = useRouter();

  return (
    <section className="border-y bg-white py-3 shadow-sm sm:rounded-xl sm:border">
      <div className="px-3 pb-2 text-[15px] font-semibold">People you may know</div>
      <div className="flex gap-2 overflow-x-auto px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {people.map((person) => {
          const incoming = requestIds.has(person.id);
          const requested = sentRequestIds.has(person.id);
          const busy = busyId === person.id;

          return (
            <div
              key={person.id}
              role="link"
              tabIndex={0}
              onClick={() => router.push(`/people/${person.id}`)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  router.push(`/people/${person.id}`);
                }
              }}
              className="w-[155px] shrink-0 cursor-pointer rounded-xl border p-3 text-center transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2"
              aria-label={`Open ${person.name}'s profile`}
            >
              <div className="mx-auto w-fit"><Avatar user={person} size="lg" /></div>
              <div className="mt-2 truncate text-[14px] font-semibold">{person.name}</div>
              {(person.reason || person.nearbyLabel) && (
                <div className="truncate text-[11px] text-slate-500">
                  {person.reason || person.nearbyLabel}
                </div>
              )}
              <button
                type="button"
                disabled={busy || requested}
                onClick={(event) => {
                  event.stopPropagation();
                  void (incoming ? onConfirm(person.id) : onAdd(person.id));
                }}
                onKeyDown={(event) => event.stopPropagation()}
                className={`mt-2 flex w-full items-center justify-center gap-1 rounded-lg py-1.5 text-[12px] font-bold transition disabled:cursor-default ${
                  requested
                    ? "bg-slate-200 text-slate-600"
                    : "bg-red-600 text-white active:scale-[0.98] disabled:opacity-70"
                }`}
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : requested ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <UserPlus className="h-3.5 w-3.5" />
                )}
                {busy ? "Sending..." : requested ? "Requested" : incoming ? "Confirm" : "Add"}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function RoomFeedCard({
  item,
  widthClass,
}: {
  item: Extract<SocialFeedItem, { type: "ROOM" }>;
  widthClass: string;
}) {
  const cardRef = useRef<HTMLAnchorElement>(null);
  const [viewCount, setViewCount] = useState<number | null>(null);
  const sent = useRef(false);

  useEffect(() => {
    const node = cardRef.current;
    if (!node || sent.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.5) || sent.current) return;
      sent.current = true;
      observer.disconnect();
      void (async () => {
        try {
          const storageKey = "roomkhoj:feed-impression-visitor";
          let visitorKey = localStorage.getItem(storageKey);
          if (!visitorKey) {
            visitorKey = crypto.randomUUID().replace(/-/g, "");
            localStorage.setItem(storageKey, visitorKey);
          }
          const response = await fetch(
            `${backendUrl}/public/social/rooms/${encodeURIComponent(item.room.id)}/impression`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ visitorKey }),
              keepalive: true,
            },
          );
          if (!response.ok) return;
          const result = await response.json();
          const count = Number(result?.viewCount ?? result?.data?.viewCount);
          if (Number.isFinite(count) && count >= 0) setViewCount(count);
        } catch {
          // Feed browsing must keep working if analytics is temporarily unavailable.
        }
      })();
    }, { threshold: [0.5] });
    observer.observe(node);
    return () => observer.disconnect();
  }, [item.room.id]);

  return (
    <Link
      ref={cardRef}
      href={`/property/${item.room.id}`}
      className={`relative block shrink-0 snap-center overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm ${widthClass}`}
    >
      {item.room.image ? (
        <img
          src={media(item.room.image)}
          alt={item.room.title}
          loading="lazy"
          decoding="async"
          className="h-[300px] w-full object-cover sm:h-[360px]"
        />
      ) : (
        <div className="flex h-[220px] w-full items-center justify-center bg-slate-100 text-sm font-semibold text-slate-400 sm:h-[280px]">
          Room photo
        </div>
      )}
      <div className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-white/95 px-2 py-1 text-xs font-semibold text-slate-700 shadow-sm" aria-label={viewCount === null ? "Room feed views loading" : `${viewCount} unique feed viewers`}>
        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{viewCount === null ? "—" : viewCount.toLocaleString()}</span>
      </div>
      <div className="p-3">
        <div className="text-[11px] font-bold uppercase tracking-wide text-red-600">Room near you</div>
        <div className="mt-0.5 line-clamp-2 text-[16px] font-semibold leading-tight">{item.room.title}</div>
        <div className="mt-1 text-[15px] font-bold text-red-600">Rs. {Number(item.room.price).toLocaleString("en-IN")}/mo</div>
        <div className="mt-1 flex items-center gap-1 text-[12px] text-slate-500">
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{item.room.area || item.room.city || "Nepal"}</span>
        </div>
      </div>
    </Link>
  );
}

function RoomCarousel({
  items,
}: {
  items: Array<Extract<SocialFeedItem, { type: "ROOM" }>>;
}) {
  if (!items.length) return null;

  return (
    <section className="overflow-hidden border-y bg-white py-2 shadow-sm sm:rounded-xl sm:border">
      <div className="flex items-center justify-between px-3 pb-2">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wide text-red-600">Rooms near you</div>
          <p className="mt-0.5 text-[11px] text-slate-500">Side swipe गरेर अरू room हेर्नुहोस्</p>
        </div>
        {items.length > 1 && <div className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-500">{items.length} rooms</div>}
      </div>
      <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain px-2 pb-1 touch-pan-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map((item) => (
          <RoomFeedCard
            key={item.id}
            item={item}
            widthClass={items.length > 1 ? "w-[92%] sm:w-[72%]" : "w-full"}
          />
        ))}
      </div>
    </section>
  );
}

function JobCard({ item }: { item: Extract<SocialFeedItem, { type: "JOB" }> }) {
  return (
    <Link href={`/job/${item.job.id}`} className="block border-y bg-white p-4 shadow-sm sm:rounded-xl sm:border">
      <div className="flex gap-3">
        <div className="rounded-xl bg-red-50 p-3 text-red-600"><BriefcaseBusiness className="h-6 w-6" /></div>
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wide text-red-600">Job opportunity</div>
          <div className="truncate text-[16px] font-semibold">{item.job.jobTitle}</div>
          <div className="text-[13px] text-slate-600">{item.job.companyName || "RoomKhoj employer"}</div>
          <div className="mt-1 text-[13px] font-semibold">
            {item.job.salary ? `Rs. ${Number(item.job.salary).toLocaleString("en-IN")}` : "Salary negotiable"}
          </div>
          <div className="mt-1 flex items-center gap-1 text-[12px] text-slate-500"><MapPin className="h-3.5 w-3.5" /> {item.job.location}</div>
        </div>
      </div>
    </Link>
  );
}

function StoryViewer({
  story,
  own,
  onClose,
  onDelete,
}: {
  story: SocialStory;
  own: boolean;
  onClose: () => void;
  onDelete: () => void | Promise<void>;
}) {
  const user = useUserStore((state) => state.user);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [reaction, setReaction] = useState<StoryReactionType | null>(
    story.reactionByMe || null,
  );
  const [reactionCount, setReactionCount] = useState(
    Number(story.reactionCount || 0),
  );
  const [replyText, setReplyText] = useState("");
  const [replying, setReplying] = useState(false);
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insights, setInsights] = useState<Awaited<
    ReturnType<typeof socialService.storyViewers>
  > | null>(null);

  const reactions: Array<{
    type: StoryReactionType;
    emoji: string;
    label: string;
  }> = [
    { type: "LOVE", emoji: "❤️", label: "Love" },
    { type: "HAHA", emoji: "😂", label: "Haha" },
    { type: "WOW", emoji: "😮", label: "Wow" },
    { type: "SAD", emoji: "😢", label: "Sad" },
    { type: "ANGRY", emoji: "😡", label: "Angry" },
  ];

  useEffect(() => {
    const video = videoRef.current;
    const audio = audioRef.current;

    if (video) {
      video.currentTime = 0;
      void video.play().catch(() => undefined);
    }

    if (audio) {
      audio.currentTime = 0;
      void audio.play().catch(() => undefined);
    }

    return () => {
      video?.pause();
      audio?.pause();
    };
  }, [story.id]);

  const loadInsights = async () => {
    if (!own || insightsLoading) return;
    setInsightsOpen(true);
    setInsightsLoading(true);
    try {
      setInsights(await socialService.storyViewers(story.id));
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || "Story viewers load गर्न सकिएन।",
      );
    } finally {
      setInsightsLoading(false);
    }
  };

  const toggleReaction = async (next: StoryReactionType) => {
    if (!user) {
      window.dispatchEvent(new Event("roomkhoj:open-login"));
      return;
    }
    if (own) return;

    const previous = reaction;
    const previousCount = reactionCount;

    try {
      if (previous === next) {
        setReaction(null);
        setReactionCount(Math.max(0, previousCount - 1));
        const result = await socialService.removeStoryReaction(story.id);
        setReactionCount(Number(result.reactionCount || 0));
        return;
      }

      setReaction(next);
      if (!previous) setReactionCount(previousCount + 1);
      const result = await socialService.reactStory(story.id, next);
      setReaction(result.reaction);
      setReactionCount(Number(result.reactionCount || 0));
    } catch (error: any) {
      setReaction(previous);
      setReactionCount(previousCount);
      toast.error(
        error?.response?.data?.message || "Story reaction पठाउन सकिएन।",
      );
    }
  };

  const sendReply = async () => {
    if (!user) {
      window.dispatchEvent(new Event("roomkhoj:open-login"));
      return;
    }
    const value = replyText.trim();
    if (!value || replying || own) return;

    setReplying(true);
    try {
      await socialService.replyStory(story.id, value);
      setReplyText("");
      toast.success("Story reply पठाइयो");
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || "Story reply पठाउन सकिएन।",
      );
    } finally {
      setReplying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[240] flex items-center justify-center bg-black/95 p-0 sm:p-3">
      <button
        type="button"
        onClick={onClose}
        className="absolute right-4 top-[calc(1rem+env(safe-area-inset-top))] z-30 rounded-full bg-black/45 p-2 text-white backdrop-blur"
        aria-label="Close story"
      >
        <X className="h-6 w-6" />
      </button>

      {own && (
        <button
          type="button"
          onClick={() => void onDelete()}
          className="absolute left-4 top-[calc(1rem+env(safe-area-inset-top))] z-30 rounded-full bg-red-600 px-4 py-2 text-[13px] font-bold text-white"
        >
          Delete
        </button>
      )}

      <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-black sm:h-auto sm:max-h-[94vh] sm:max-w-[560px]">
        {story.mediaType === "VIDEO" ? (
          <video
            ref={videoRef}
            src={media(story.mediaUrl)}
            autoPlay
            playsInline
            controls={false}
            disablePictureInPicture
            muted={Boolean(story.music)}
            preload="auto"
            onContextMenu={(event) => event.preventDefault()}
            className="h-full max-h-[100dvh] w-full object-contain sm:max-h-[94vh]"
          />
        ) : (
          <img
            src={media(story.mediaUrl)}
            alt="Story"
            className="h-full max-h-[100dvh] w-full object-contain sm:max-h-[94vh]"
          />
        )}

        {story.caption && (
          <div className="absolute left-4 right-4 top-[calc(4.5rem+env(safe-area-inset-top))] rounded-xl bg-black/45 px-3 py-2 text-sm font-semibold text-white backdrop-blur">
            {story.caption}
          </div>
        )}

        {story.music?.audioUrl && (
          <>
            <audio
              ref={audioRef}
              src={story.music.audioUrl}
              autoPlay
              loop
              preload="auto"
            />
            <div className="absolute bottom-[calc(7.8rem+env(safe-area-inset-bottom))] left-4 right-4 flex items-center gap-2 rounded-xl bg-black/60 px-3 py-2 text-white backdrop-blur">
              <span className="text-base">♪</span>
              <div className="min-w-0">
                <div className="truncate text-xs font-bold">
                  {story.music.title}
                </div>
                <div className="truncate text-[10px] text-white/65">
                  {story.music.artist}
                </div>
              </div>
            </div>
          </>
        )}

        {own ? (
          <button
            type="button"
            onClick={() => void loadInsights()}
            className="absolute bottom-[calc(1rem+env(safe-area-inset-bottom))] left-4 right-4 z-20 flex items-center justify-center gap-2 rounded-full bg-black/65 px-4 py-3 text-sm font-bold text-white backdrop-blur"
          >
            <Eye className="h-5 w-5" />
            Seen by {Number(story.viewCount || insights?.viewCount || 0)}
            {reactionCount > 0 ? ` · ${reactionCount} reactions` : ""}
          </button>
        ) : (
          <div className="absolute bottom-[calc(0.7rem+env(safe-area-inset-bottom))] left-3 right-3 z-20 space-y-2">
            <div className="flex items-center justify-center gap-2">
              {reactions.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => void toggleReaction(item.type)}
                  aria-label={item.label}
                  className={`flex h-11 w-11 items-center justify-center rounded-full text-2xl transition active:scale-90 ${
                    reaction === item.type
                      ? "bg-white ring-2 ring-red-500"
                      : "bg-black/55 backdrop-blur"
                  }`}
                >
                  {item.emoji}
                </button>
              ))}
            </div>

            <form
              onSubmit={(event) => {
                event.preventDefault();
                void sendReply();
              }}
              className="flex items-center gap-2 rounded-full bg-black/65 p-1.5 pl-4 backdrop-blur"
            >
              <input
                value={replyText}
                onChange={(event) => setReplyText(event.target.value)}
                maxLength={1000}
                placeholder="Reply to story…"
                className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/60"
              />
              <button
                type="submit"
                disabled={!replyText.trim() || replying}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-red-600 text-white disabled:opacity-40"
                aria-label="Send story reply"
              >
                {replying ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </form>
          </div>
        )}
      </div>

      {own && insightsOpen && (
        <div className="absolute inset-0 z-40 flex items-end bg-black/45">
          <button
            type="button"
            className="absolute inset-0"
            onClick={() => setInsightsOpen(false)}
            aria-label="Close story insights"
          />
          <div className="relative z-10 max-h-[72vh] w-full overflow-y-auto rounded-t-3xl bg-white p-4 text-slate-950 shadow-2xl sm:mx-auto sm:max-w-[560px]">
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-300" />
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black">Story activity</h3>
                <p className="text-xs text-slate-500">
                  {insights?.viewCount ?? story.viewCount ?? 0} views ·{" "}
                  {insights?.reactionCount ?? reactionCount} reactions ·{" "}
                  {insights?.replyCount ?? 0} replies
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInsightsOpen(false)}
                className="rounded-full bg-slate-100 p-2"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {insightsLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : (
              <>
                {Boolean(insights?.replies?.length) && (
                  <div className="mt-5">
                    <div className="mb-2 text-xs font-black uppercase tracking-wide text-slate-500">
                      Replies
                    </div>
                    <div className="space-y-2">
                      {insights?.replies.map((reply) => (
                        <div
                          key={reply.id}
                          className="flex gap-3 rounded-2xl bg-slate-50 p-3"
                        >
                          <Avatar user={reply.user} />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-bold">
                              {reply.user.name}
                            </div>
                            <div className="mt-0.5 whitespace-pre-wrap text-sm text-slate-700">
                              {reply.content}
                            </div>
                            <div className="mt-1 text-[11px] text-slate-400">
                              {ago(reply.createdAt)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-5">
                  <div className="mb-2 text-xs font-black uppercase tracking-wide text-slate-500">
                    Viewers
                  </div>
                  {insights?.viewers?.length ? (
                    <div className="space-y-1">
                      {insights.viewers.map((viewer) => {
                        const emoji =
                          viewer.reaction === "LOVE"
                            ? "❤️"
                            : viewer.reaction === "HAHA"
                              ? "😂"
                              : viewer.reaction === "WOW"
                                ? "😮"
                                : viewer.reaction === "SAD"
                                  ? "😢"
                                  : viewer.reaction === "ANGRY"
                                    ? "😡"
                                    : "";
                        return (
                          <Link
                            key={viewer.user.id}
                            href={`/people/${viewer.user.id}`}
                            className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-slate-50"
                          >
                            <Avatar user={viewer.user} />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-sm font-bold">
                                {viewer.user.name}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                Viewed {ago(viewer.viewedAt)}
                              </div>
                            </div>
                            {emoji && <span className="text-xl">{emoji}</span>}
                          </Link>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="py-8 text-center text-sm text-slate-500">
                      अहिलेसम्म कसैले story हेरेको छैन।
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ActionButton({
  label,
  onClick,
  danger = false,
}: {
  label: string;
  onClick: () => void | Promise<void>;
  danger?: boolean;
}) {
  return (
    <button
      onClick={() => void onClick()}
      className={`block w-full rounded-lg px-3 py-2 text-left text-[13px] font-semibold hover:bg-slate-100 ${danger ? "text-red-600" : "text-slate-700"}`}
    >
      {label}
    </button>
  );
}
