"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs, addDoc, serverTimestamp, orderBy } from "firebase/firestore";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Book, Loader2, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";

interface Notebook {
  id: string;
  title: string;
  createdAt: { toDate: () => Date } | null;
}

export default function DashboardPage() {
  const { user, loading, signOut } = useAuth();
  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const [fetching, setFetching] = useState(true);
  const router = useRouter();

  const fetchNotebooks = async () => {
    if (!user) return;
    try {
      const q = query(
        collection(db, "notebooks"),
        where("userId", "==", user.uid),
        orderBy("createdAt", "desc")
      );
      const querySnapshot = await getDocs(q);
      const fetchedNotebooks: Notebook[] = [];
      querySnapshot.forEach((doc) => {
        fetchedNotebooks.push({ id: doc.id, ...doc.data() } as Notebook);
      });
      setNotebooks(fetchedNotebooks);
    } catch (error) {
      console.error("Error fetching notebooks:", error);
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    } else if (user) {
      fetchNotebooks();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loading, router]);

  const createNotebook = async () => {
    if (!user) return;
    try {
      const docRef = await addDoc(collection(db, "notebooks"), {
        userId: user.uid,
        title: "New Notebook",
        createdAt: serverTimestamp(),
        content: "",
      });
      router.push(`/learn/${docRef.id}`);
    } catch (error) {
      console.error("Error creating notebook:", error);
    }
  };

  if (loading || (user && fetching)) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="bg-white dark:bg-gray-800 shadow">
        <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8 flex justify-between items-center">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            My Notebooks
          </h1>
          <Button variant="ghost" onClick={signOut}>
            <LogOut className="h-5 w-5 mr-2" />
            Sign Out
          </Button>
        </div>
      </header>
      <main>
        <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
          <div className="px-4 py-6 sm:px-0">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <Button
                variant="outline"
                className="h-[200px] flex flex-col items-center justify-center border-dashed border-2"
                onClick={createNotebook}
              >
                <Plus className="h-10 w-10 mb-2" />
                <span>Create New Notebook</span>
              </Button>
              {notebooks.map((notebook) => (
                <Link key={notebook.id} href={`/learn/${notebook.id}`}>
                  <Card className="h-[200px] hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors cursor-pointer flex flex-col justify-between">
                    <CardHeader>
                      <CardTitle className="flex items-center">
                        <Book className="h-5 w-5 mr-2" />
                        {notebook.title}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-gray-500">
                        Created: {notebook.createdAt?.toDate().toLocaleDateString()}
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
