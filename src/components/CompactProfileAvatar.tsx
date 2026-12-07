import { useState } from "react";
import { Sparkles } from "lucide-react";
import { savedProfileFrame } from "@/lib/profile-appearance";

type Props = {
  image?: string | null | undefined;
  username: string;
  frame: string;
  equippedFrame?: string | undefined;
  level: number;
  size?: "header" | "mobile" | "friend";
};

function Portrait({ image, username }: Pick<Props, "image" | "username">) {
  const [failed, setFailed] = useState(false);
  return image && !failed ? (
    <img src={image} alt="" decoding="async" loading="lazy" onError={() => setFailed(true)} />
  ) : <span>{username.trim().charAt(0).toUpperCase() || "?"}</span>;
}

export function CompactProfileAvatar({ image, username, frame, equippedFrame, level, size = "header" }: Props) {
  const appearance = savedProfileFrame(frame, equippedFrame, level);
  return (
    <span aria-hidden="true" className={`compact-profile-avatar compact-profile-avatar-${size}`}>
      <span className={`profile-frame ${appearance.className}`}>
        <span className="profile-frame-image">
          <Portrait key={image ?? ""} image={image} username={username} />
        </span>
        {appearance.sparkle && <Sparkles aria-hidden="true" className="profile-frame-sparkle compact-profile-sparkle" />}
      </span>
    </span>
  );
}
