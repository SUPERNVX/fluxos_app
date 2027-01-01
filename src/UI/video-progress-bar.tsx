import type React from "react"
import { useState, useRef, useCallback, useEffect } from "react"
import { cn } from "../lib/utils"
import { formatTime } from "../lib/formatTime"

interface VideoProgressBarProps {
    currentTime: number
    duration: number
    onSeek: (time: number) => void
    onScrubStart?: () => void
    onScrubEnd?: () => void
    className?: string
}

export function VideoProgressBar({ currentTime, duration, onSeek, onScrubStart, onScrubEnd, className }: VideoProgressBarProps) {
    const [isHovered, setIsHovered] = useState(false)
    const [isDragging, setIsDragging] = useState(false)
    const [isActive, setIsActive] = useState(false) // Mobile: "Expanded" state
    const [hoverTime, setHoverTime] = useState(0)
    const [hoverPosition, setHoverPosition] = useState(0)

    // Auto-hide active state after 3 seconds of no interaction
    const activeTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

    const barRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        return () => {
            if (activeTimeoutRef.current) clearTimeout(activeTimeoutRef.current)
        }
    }, [])

    const activate = () => {
        setIsActive(true)
        if (activeTimeoutRef.current) clearTimeout(activeTimeoutRef.current)
        activeTimeoutRef.current = setTimeout(() => setIsActive(false), 3000)
    }

    const calculateTime = useCallback(
        (clientX: number) => {
            if (!barRef.current) return { time: 0, percentage: 0 }
            const rect = barRef.current.getBoundingClientRect()
            const x = clientX - rect.left
            const percentage = Math.max(0, Math.min(1, x / rect.width))
            const time = percentage * duration
            return { time, percentage }
        },
        [duration],
    )

    const handleMouseMove = useCallback(
        (e: React.MouseEvent<HTMLDivElement>) => {
            const { time, percentage } = calculateTime(e.clientX)
            setHoverPosition(percentage * 100)
            setHoverTime(time)

            if (isDragging) {
                activate()
                onSeek(time)
            }
        },
        [calculateTime, isDragging, onSeek],
    )

    const handleMouseDown = useCallback(
        (e: React.MouseEvent<HTMLDivElement>) => {
            // If not active, FIRST CLICK just expands
            if (!isActive) {
                activate()
                return
            }

            // If active, start dragging/seeking
            setIsDragging(true)
            activate()
            if (onScrubStart) onScrubStart()

            // Immediate update on click if already active
            const { time, percentage } = calculateTime(e.clientX)
            setHoverPosition(percentage * 100) // Visual update
            setHoverTime(time)
            onSeek(time)

            const onMouseMove = (moveEvent: MouseEvent) => {
                if (!barRef.current) return
                const { time, percentage } = calculateTime(moveEvent.clientX)
                setHoverPosition(percentage * 100)
                setHoverTime(time)
                onSeek(time)
                activate()
            }

            const onMouseUp = () => {
                setIsDragging(false)
                if (onScrubEnd) onScrubEnd()
                window.removeEventListener("mousemove", onMouseMove)
                window.removeEventListener("mouseup", onMouseUp)
            }

            window.addEventListener("mousemove", onMouseMove)
            window.addEventListener("mouseup", onMouseUp)
        },
        [calculateTime, onSeek, onScrubStart, onScrubEnd, isActive]
    )

    // Mobile Touch Handling
    const handleTouchStart = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
        if (!isActive) {
            activate()
            return // Just expand
        }

        setIsDragging(true)
        activate()
        if (onScrubStart) onScrubStart()

        const { time, percentage } = calculateTime(e.touches[0].clientX)
        setHoverPosition(percentage * 100)
        setHoverTime(time)
        onSeek(time)
    }, [calculateTime, isActive, onSeek, onScrubStart])

    const handleTouchMove = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
        if (isDragging) {
            const { time, percentage } = calculateTime(e.touches[0].clientX)
            setHoverPosition(percentage * 100)
            setHoverTime(time)
            onSeek(time)
            activate()
        }
    }, [calculateTime, isDragging, onSeek])

    const handleTouchEnd = useCallback(() => {
        setIsDragging(false)
        if (onScrubEnd) onScrubEnd()
        activate()
    }, [onScrubEnd])

    const progressPercentage = duration > 0 ? (currentTime / duration) * 100 : 0
    const isExpanded = isHovered || isDragging || isActive

    return (
        <div className={cn("w-full h-12 flex items-center justify-center select-none touch-none", className)}>
            <div
                className="relative w-full flex items-center h-full"
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
                onMouseMove={handleMouseMove}
                onMouseDown={handleMouseDown}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
            >
                {/* Time Tooltip */}
                <div
                    className={cn(
                        "absolute -top-8 text-cyan-400 text-xs font-bold font-mono transition-opacity duration-200 ease-out tabular-nums pointer-events-none z-30 bg-black/80 px-2 py-1 rounded",
                        (isHovered || isDragging) ? "opacity-100" : "opacity-0",
                    )}
                    style={{
                        left: `${hoverPosition}%`,
                        transform: "translateX(-50%)",
                    }}
                >
                    {formatTime(hoverTime)}
                </div>

                {/* Current time - left side */}
                <div
                    className={cn(
                        "relative transition-all duration-300 ease-out overflow-visible z-10",
                        isExpanded ? "w-0 mr-0 opacity-0" : "w-[40px] mr-2 opacity-100"
                    )}
                >
                    <span
                        className={cn(
                            "absolute right-0 top-1/2 -translate-y-1/2 text-xs font-mono text-cyan-500/80",
                        )}
                    >
                        {formatTime(currentTime)}
                    </span>
                </div>

                {/* Progress bar - center */}
                <div className="relative flex-1 min-w-0 transition-all duration-300 ease-out h-full flex items-center">
                    <div
                        ref={barRef}
                        className={cn(
                            "relative rounded-full overflow-hidden transition-all duration-300 ease-out w-full shadow-[0_0_10px_rgba(0,0,0,0.5)]",
                            isExpanded ? "h-6 bg-zinc-800/80 border border-cyan-500/30" : "h-1.5 bg-zinc-800/50",
                        )}
                    >
                        {/* Filled progress */}
                        <div
                            className="absolute inset-y-0 left-0 bg-cyan-500 will-change-[width] shadow-[0_0_10px_#00ffff]"
                            style={{
                                width: `${progressPercentage}%`,
                                transition: isDragging ? 'none' : 'width 0.1s linear'
                            }}
                        />

                        {/* Scanline/Texture overlay on bar */}
                        {isExpanded && (
                            <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.1)_50%,transparent_100%)] opacity-30 pointer-events-none" />
                        )}

                        {/* Seek Head / Hover Indicator */}
                        <div
                            className={cn(
                                "absolute top-0 bottom-0 w-1 bg-white shadow-[0_0_10px_white] transition-opacity duration-200 ease-out z-20",
                                (isHovered || isDragging) ? "opacity-100" : "opacity-0",
                            )}
                            style={{
                                left: `${hoverPosition}%`,
                                transform: "translateX(-50%)",
                            }}
                        />
                    </div>
                </div>

                {/* Duration - right side */}
                <div
                    className={cn(
                        "relative transition-all duration-300 ease-out overflow-visible z-10",
                        isExpanded ? "w-0 ml-0 opacity-0" : "w-[40px] ml-2 opacity-100"
                    )}
                >
                    <span
                        className={cn(
                            "absolute left-0 top-1/2 -translate-y-1/2 text-xs font-mono text-cyan-500/80",
                        )}
                    >
                        {formatTime(duration)}
                    </span>
                </div>
            </div>
        </div>
    )
}
