"use client";

import { imageUrl } from "@/utils/api";
import { useGuide } from "./useOriginals";
import S from "./originals.module.css";

/**
 * The "how to measure" video, set by admin: a YouTube embed or an uploaded
 * file. Shows a placeholder while loading and when none is set.
 */
export default function VideoGuide() {
  const { data } = useGuide();
  const video = data?.video ?? null;

  return (
    <div className={S.video}>
      {video?.kind === "youtube" && (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${video.id}?rel=0`}
          title={video.title}
          loading="lazy"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
        />
      )}

      {video?.kind === "file" && <video src={imageUrl(video.src)} controls preload="metadata" title={video.title} />}

      {!video && (
        <div className={S.videoEmpty}>
          <span className={S.play}>
            <i className="bi bi-play-fill" />
          </span>
          <b>{data ? "Video guide coming soon" : "Loading video…"}</b>
        </div>
      )}
    </div>
  );
}
