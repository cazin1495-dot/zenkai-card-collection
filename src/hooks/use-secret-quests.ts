import { useEffect, useState } from "react";
import { getSecretQuests, type SecretQuestState } from "@/lib/quests";

import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { readBeta2Secrets } from "@/lib/secrets.beta2";
function useOnlineSecretQuests(){
 const {session}=useAuth();
 const id=session?.user.id??"";
 const query=useQuery({queryKey:["beta2-secrets",id],queryFn:()=>readBeta2Secrets(id),enabled:!!id,staleTime:30000,refetchInterval:120000,refetchIntervalInBackground:false});
 return {state:query.data??null,error:query.isError};
}
function useLocalSecretQuests() {
  const [snapshot, setSnapshot] = useState<{ state: SecretQuestState | null; error: boolean }>({
    state: null,
    error: false,
  });
  useEffect(() => {
    if (import.meta.env.MODE === "beta2") return;

    const refresh = () => {
      try {
        setSnapshot({ state: getSecretQuests(), error: false });
      } catch {
        setSnapshot({ state: null, error: true });
      }
    };
    refresh();
    window.addEventListener("zenkai:guest-updated", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("zenkai:guest-updated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  return snapshot;
}
export const useSecretQuests = import.meta.env.MODE === "beta2" ? useOnlineSecretQuests : useLocalSecretQuests;
