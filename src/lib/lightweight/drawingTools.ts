import type { ChartTool } from "./chartDrawings.ts";

export type DrawingToolGroupId =
  | "cursor"
  | "lines"
  | "fibonacci"
  | "patterns"
  | "position"
  | "brush"
  | "annotations"
  | "icons"
  | "measure"
  | "magnet"
  | "lock"
  | "visibility"
  | "delete"
  | "favorites";

export type DrawingTool = {
  id: ChartTool;
  label: string;
  icon: string;
  shortcut?: string;
  favoriteEnabled?: boolean;
};

export type DrawingToolSection = {
  title: string;
  tools: DrawingTool[];
};

export type DrawingToolGroup = {
  id: DrawingToolGroupId;
  label: string;
  icon: string;
  sections: DrawingToolSection[];
};

const tool = (
  id: ChartTool,
  label: string,
  icon: string,
  options: Pick<DrawingTool, "shortcut" | "favoriteEnabled"> = {}
): DrawingTool => ({
  id,
  label,
  icon,
  favoriteEnabled: true,
  ...options
});

export const drawingToolGroups: DrawingToolGroup[] = [
  {
    id: "cursor",
    label: "십자선",
    icon: "⌖",
    sections: [
      {
        title: "커서",
        tools: [
          tool("cursor", "크로스", "⌖", { favoriteEnabled: false }),
          tool("cursorDot", "점", "●", { favoriteEnabled: false }),
          tool("cursorArrow", "화살표", "↖", { favoriteEnabled: false }),
          tool("cursorDemo", "데모", "▷", { favoriteEnabled: false }),
          tool("eraser", "지우개", "▱", { favoriteEnabled: false })
        ]
      }
    ]
  },
  {
    id: "lines",
    label: "라인",
    icon: "╱",
    sections: [
      {
        title: "라인",
        tools: [
          tool("trendline", "추세선", "╱"),
          tool("ray", "레이", "↗"),
          tool("infoLine", "정보 라인", "ⓘ"),
          tool("extendedLine", "연장선", "⟷"),
          tool("trendAngle", "추세 각도", "∠"),
          tool("horizontal", "수평선", "━", { shortcut: "H" }),
          tool("horizontalRay", "수평 레이", "↦"),
          tool("vertical", "수직선", "│", { shortcut: "V" }),
          tool("crossLine", "십자선", "╋", { shortcut: "C" })
        ]
      },
      {
        title: "채널",
        tools: [
          tool("parallelChannel", "평행 채널", "▱"),
          tool("regressionTrend", "회귀 추세", "▰"),
          tool("flatTopBottom", "수평 상단/하단", "☰"),
          tool("disjointChannel", "평행하지 않은 채널", "◇")
        ]
      },
      {
        title: "피치포크",
        tools: [
          tool("pitchfork", "피치포크", "⋔"),
          tool("schiffPitchfork", "쉬프 피치포크", "⋕"),
          tool("modifiedSchiffPitchfork", "수정 쉬프 피치포크", "⋖"),
          tool("insidePitchfork", "피치포크 안", "⋗")
        ]
      }
    ]
  },
  {
    id: "fibonacci",
    label: "피보나치",
    icon: "≋",
    sections: [
      {
        title: "피보나치",
        tools: [
          tool("fibonacciRetracement", "피보나치 되돌림", "≋"),
          tool("trendBasedFibExtension", "추세 기반 피보나치 확장", "⟱"),
          tool("fibonacciChannel", "피보나치 채널", "☷"),
          tool("fibonacciTimeZone", "피보나치 타임존", "▥"),
          tool("fibonacciSpeedResistanceFan", "피보나치 스피드 저항 팬", "◿"),
          tool("trendBasedFibTime", "추세 기반 피보나치 시간", "▯"),
          tool("fibonacciCircle", "피보나치 서클", "◎"),
          tool("fibonacciSpiral", "피보나치 나선", "◉"),
          tool("fibonacciSpeedResistanceArc", "피보나치 스피드 저항 아크", "◜"),
          tool("fibonacciWedge", "피보나치 웨지", "◔"),
          tool("pitchfan", "피치팬", "✺")
        ]
      },
      {
        title: "갠",
        tools: [
          tool("gannBox", "갠 박스", "▦"),
          tool("gannSquareFixed", "갠 스퀘어 고정", "▧"),
          tool("gannSquare", "갠 스퀘어", "▩"),
          tool("gannFan", "갠 팬", "◺")
        ]
      }
    ]
  },
  {
    id: "patterns",
    label: "패턴",
    icon: "⌘",
    sections: [
      {
        title: "패턴",
        tools: [
          tool("xabcdPattern", "XABCD 패턴", "M"),
          tool("cypherPattern", "사이퍼 패턴", "M"),
          tool("headAndShoulders", "헤드 앤 숄더", "♙"),
          tool("abcdPattern", "ABCD 패턴", "□"),
          tool("trianglePattern", "삼각형 패턴", "△"),
          tool("threeDrivesPattern", "쓰리 드라이브 패턴", "〽")
        ]
      },
      {
        title: "엘리엇 파동",
        tools: [
          tool("elliottImpulseWave", "엘리엇 충격 파동 (1·2·3·4·5)", "123"),
          tool("elliottCorrectionWave", "엘리엇 조정 파동 (A·B·C)", "ABC"),
          tool("elliottTriangleWave", "엘리엇 삼각 파동 (A·B·C·D·E)", "△"),
          tool("elliottDoubleCombo", "엘리엇 이중 콤보 파동 (W·X·Y)", "WXY"),
          tool("elliottTripleCombo", "엘리엇 삼중 콤보 파동 (W·X·Y·X·Z)", "WXZ")
        ]
      },
      {
        title: "사이클",
        tools: [
          tool("cyclicLines", "순환선", "▥"),
          tool("timeCycles", "시간 주기", "∿"),
          tool("sineLine", "사인 라인", "∿")
        ]
      }
    ]
  },
  {
    id: "position",
    label: "예측 및 측정 도구",
    icon: "↕",
    sections: [
      {
        title: "예측 및 측정 도구",
        tools: [
          tool("longPosition", "매수 포지션", "L"),
          tool("shortPosition", "매도 포지션", "S"),
          tool("forecast", "포지션 예측", "▥"),
          tool("barPattern", "바 패턴", "▥"),
          tool("ghostFeed", "고스트 피드", "〽"),
          tool("projection", "섹터", "◜")
        ]
      },
      {
        title: "거래량 기반",
        tools: [
          tool("anchoredVwap", "고정 VWAP", "⚓"),
          tool("fixedRangeVolumeProfile", "고정 범위 볼륨 프로필", "▦"),
          tool("fixedVolumeProfile", "고정 거래량 프로파일", "▥")
        ]
      },
      {
        title: "측정 도구",
        tools: [
          tool("priceRange", "가격 범위", "↕"),
          tool("dateRange", "날짜 범위", "↔"),
          tool("datePriceRange", "날짜 및 가격 범위", "□")
        ]
      }
    ]
  },
  {
    id: "brush",
    label: "브러시와 도형",
    icon: "✎",
    sections: [
      {
        title: "브러시",
        tools: [tool("brush", "브러시", "⌁"), tool("highlighter", "형광펜", "▱")]
      },
      {
        title: "화살표",
        tools: [
          tool("arrowMarker", "화살표 마커", "➚"),
          tool("arrow", "화살표", "➜"),
          tool("upArrow", "위쪽 화살표", "⇧"),
          tool("downArrow", "아래쪽 화살표", "⇩")
        ]
      },
      {
        title: "도형",
        tools: [
          tool("rectangle", "사각형", "□"),
          tool("rotatedRectangle", "회전된 사각형", "◇"),
          tool("path", "경로", "⌁"),
          tool("circle", "원", "○"),
          tool("ellipse", "타원", "◯"),
          tool("polyline", "폴리라인", "⌗"),
          tool("triangle", "삼각형", "△"),
          tool("arc", "호", "◜"),
          tool("curve", "곡선", "⌒"),
          tool("doubleCurve", "이중 곡선", "∽")
        ]
      }
    ]
  },
  {
    id: "annotations",
    label: "텍스트와 노트",
    icon: "T",
    sections: [
      {
        title: "텍스트 및 노트",
        tools: [
          tool("text", "텍스트", "T"),
          tool("note", "노트", "▣"),
          tool("priceNote", "가격 노트", "$"),
          tool("pin", "핀", "⌖"),
          tool("table", "테이블", "▤"),
          tool("callout", "말풍선", "▱"),
          tool("comment", "코멘트", "▭"),
          tool("priceLabel", "가격 라벨", "▰"),
          tool("flagMark", "깃발 마크", "⚑")
        ]
      },
      {
        title: "콘텐츠",
        tools: [tool("image", "이미지", "▧"), tool("post", "포스트", "X"), tool("idea", "아이디어", "◉")]
      }
    ]
  },
  {
    id: "icons",
    label: "아이콘",
    icon: "☺",
    sections: [
      {
        title: "스마일 및 심볼",
        tools: [
          tool("emojiSmile", "스마일", "😀"),
          tool("emojiHeart", "하트", "♡"),
          tool("emojiFlag", "깃발", "⚑"),
          tool("emojiRocket", "로켓", "🚀"),
          tool("emojiLight", "아이디어", "💡")
        ]
      }
    ]
  },
  {
    id: "measure",
    label: "측정",
    icon: "▱",
    sections: [{ title: "측정", tools: [tool("measure", "측정", "▱"), tool("zoom", "확대", "⊕")] }]
  },
  {
    id: "magnet",
    label: "마그넷",
    icon: "∩",
    sections: [{ title: "마그넷", tools: [tool("weakMagnet", "약한 마그넷", "∩"), tool("strongMagnet", "강한 마그넷", "⋂")] }]
  },
  {
    id: "lock",
    label: "잠금",
    icon: "🔒",
    sections: [{ title: "잠금", tools: [tool("lockDrawings", "드로잉 잠금", "🔒", { favoriteEnabled: false })] }]
  },
  {
    id: "visibility",
    label: "숨기기",
    icon: "◉",
    sections: [
      {
        title: "숨기기",
        tools: [
          tool("hideDrawings", "드로잉 숨기기", "◉", { favoriteEnabled: false }),
          tool("hideIndicators", "인디케이터 숨기기", "◌", { favoriteEnabled: false }),
          tool("hideAll", "모두 숨기기", "◎", { favoriteEnabled: false })
        ]
      }
    ]
  },
  {
    id: "delete",
    label: "삭제",
    icon: "⌫",
    sections: [{ title: "삭제", tools: [tool("deleteDrawings", "드로잉 삭제", "⌫", { favoriteEnabled: false })] }]
  },
  {
    id: "favorites",
    label: "즐겨찾기",
    icon: "☆",
    sections: []
  }
];

export const defaultFavoriteToolIds: ChartTool[] = [
  "trendline",
  "parallelChannel",
  "fibonacciRetracement",
  "longPosition",
  "shortPosition"
];

export const favoriteStorageKey = "chartmind.favoriteDrawingTools";

export const allDrawingTools = drawingToolGroups.flatMap((group) =>
  group.sections.flatMap((section) => section.tools)
);

export const findDrawingTool = (toolId: ChartTool) => allDrawingTools.find((toolItem) => toolItem.id === toolId);

export const getDefaultToolForGroup = (groupId: DrawingToolGroupId) => {
  if (groupId === "favorites") {
    return null;
  }

  const group = drawingToolGroups.find((toolGroup) => toolGroup.id === groupId);
  return group?.sections.find((section) => section.tools.length > 0)?.tools[0] ?? null;
};

export const toggleFavoriteTool = (favoriteToolIds: ChartTool[], toolId: ChartTool): ChartTool[] => {
  if (favoriteToolIds.includes(toolId)) {
    return favoriteToolIds.filter((favoriteToolId) => favoriteToolId !== toolId);
  }

  return [...favoriteToolIds, toolId];
};
