"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { db } from "@/lib/firebase";
import { doc, updateDoc, arrayUnion, onSnapshot } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Send, ChevronLeft, Save } from "lucide-react";
import ReactMarkdown from "react-markdown";

interface Message {
  role: "user" | "model";
  text: string;
}

interface Notebook {
  id: string;
  title: string;
  content: string;
  messages: Message[];
  userId: string;
}

export default function LearnPage() {
  const { id } = useParams();
  const { user, loading } = useAuth();
  const router = useRouter();
  const [notebook, setNotebook] = useState<Notebook | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
  }, [user, loading, router]);

  useEffect(() => {
    if (!user || !id) return;

    const docRef = doc(db, "notebooks", id as string);
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.userId !== user.uid) {
            router.push("/dashboard"); // Basic security
            return;
        }
        setNotebook({ id: docSnap.id, ...data } as Notebook);
        setMessages(data.messages || []);
        setNotes(data.content || "");
      } else {
        router.push("/dashboard");
      }
    });

    return () => unsubscribe();
  }, [id, user, router]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSendMessage = async () => {
    if (!input.trim() || !user || !id) return;

    const newMessage: Message = { role: "user", text: input };
    setMessages((prev) => [...prev, newMessage]);
    setInput("");
    setSending(true);

    try {
      // Optimistic update
      await updateDoc(doc(db, "notebooks", id as string), {
        messages: arrayUnion(newMessage),
      });

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: input,
          history: messages, // Send history for context
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to fetch response");
      }

      const data = await response.json();
      const aiResponse = data.response;
      const aiNotes = data.notes;

      const aiMessage: Message = { role: "model", text: aiResponse };

      // Update messages and notes in DB
      await updateDoc(doc(db, "notebooks", id as string), {
        messages: arrayUnion(aiMessage),
        content: aiNotes ? notes + "\n\n" + aiNotes : notes, // Simple append for now
      });

      // Update local state (snapshot listener will also update, but this is faster)
      // Actually snapshot listener handles it.

    } catch (error) {
      console.error("Error sending message:", error);
      // Revert optimistic update? Or show error.
    } finally {
      setSending(false);
    }
  };

  const handleNotesChange = async (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setNotes(e.target.value);
  };

  const saveNotes = async () => {
      if(!id) return;
      setSaving(true);
      try {
          await updateDoc(doc(db, "notebooks", id as string), {
              content: notes
          });
      } catch(e) {
          console.error("Error saving notes", e);
      } finally {
          setSaving(false);
      }
  }

  if (loading || !notebook) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col">
      <header className="flex h-14 items-center gap-4 border-b bg-gray-100/40 px-6 dark:bg-gray-800/40">
        <Button variant="ghost" size="icon" onClick={() => router.push("/dashboard")}>
          <ChevronLeft className="h-4 w-4" />
          <span className="sr-only">Back</span>
        </Button>
        <h1 className="text-lg font-semibold">{notebook.title}</h1>
        <div className="ml-auto">
             <Button variant="outline" size="sm" onClick={saveNotes} disabled={saving}>
                 <Save className="mr-2 h-4 w-4"/>
                 {saving ? "Saving..." : "Save Notes"}
             </Button>
        </div>
      </header>
      <div className="flex flex-1 overflow-hidden">
        {/* Left Side: Chat */}
        <div className="flex w-1/2 flex-col border-r bg-white dark:bg-gray-950">
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[80%] rounded-lg px-4 py-2 text-sm ${
                    msg.role === "user"
                      ? "bg-blue-600 text-white"
                      : "bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                  }`}
                >
                  <ReactMarkdown>{msg.text}</ReactMarkdown>
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex justify-start">
                <div className="max-w-[80%] rounded-lg px-4 py-2 text-sm bg-gray-100 dark:bg-gray-800">
                  <Loader2 className="h-4 w-4 animate-spin" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
          <div className="p-4 border-t">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex gap-2"
            >
              <Input
                placeholder="Type your message..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={sending}
              />
              <Button type="submit" disabled={sending || !input.trim()}>
                <Send className="h-4 w-4" />
                <span className="sr-only">Send</span>
              </Button>
            </form>
          </div>
        </div>

        {/* Right Side: Notes */}
        <div className="flex w-1/2 flex-col bg-gray-50 dark:bg-gray-900">
          <div className="flex items-center justify-between px-6 py-4 border-b">
            <h2 className="text-lg font-semibold">Notes</h2>
            <span className="text-xs text-muted-foreground">Auto-generated & Editable</span>
          </div>
          <div className="flex-1 p-4">
            <textarea
              className="h-full w-full resize-none rounded-md border bg-transparent p-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={notes}
              onChange={handleNotesChange}
              placeholder="Notes will appear here..."
            />
          </div>
        </div>
      </div>
    </div>
  );
}
