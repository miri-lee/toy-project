import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { MarathonApp } from "@/components/marathon-app";
import { races } from "@/lib/closures";
import { schedule, type ScheduledRace } from "@/lib/schedule";

const jtbc: ScheduledRace = {
  id: "jtbc-seoul-2026",
  name: "2026 JTBC 서울마라톤",
  date: "2026-11-01",
  startTime: null,
  venue: "광화문광장",
  distances: ["풀코스", "10km"],
  organizer: "JTBC",
  officialUrl: "https://marathon.jtbc.com/65",
  roadClosure: "map",
  closureRaceId: "jtbc-seoul-2026",
};

const parkRace: ScheduledRace = {
  id: "park-run",
  name: "공원 겨울 마라톤",
  date: "2026-12-13",
  startTime: "08:00",
  venue: "상암 월드컵공원 평화광장",
  distances: ["하프", "10km"],
  organizer: "공원러닝",
  officialUrl: "https://example.com/park-run",
  roadClosure: "none",
};

const cancelledRace: ScheduledRace = {
  id: "cancelled-run",
  name: "취소된 겨울 마라톤",
  date: "2026-12-20",
  startTime: null,
  venue: "상암 월드컵공원",
  distances: ["10km"],
  organizer: null,
  officialUrl: "https://example.com/cancelled",
  roadClosure: "unknown",
  cancelled: true,
};

function renderApp(today = "2026-12-10") {
  render(<MarathonApp races={races} schedule={{ checkedOn: "2026-12-10", sources: [], races: [jtbc, parkRace, cancelledRace] }} today={today} />);
}

const card = (name: string) => screen.getByRole("article", { name });

describe("마라톤 일정", () => {
  const articleNames = () => screen.getAllByRole("article").map((a) => within(a).getByText(/마라톤/).textContent);

  test("예정된 통제 대회가 없으면 지난 통제 대회를 맨 위에 펼쳐 두고 안내한다", () => {
    renderApp();

    expect(screen.getByRole("heading", { level: 1, name: "서울 마라톤 교통통제 지도" })).toBeInTheDocument();
    const headings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(headings).toEqual(["도로 통제 대회", "그 밖의 대회"]);
    expect(screen.getByText("예정된 도로 통제 대회가 없어, 가장 최근에 열린 대회로 통제 지도를 보여 드립니다.")).toBeInTheDocument();

    // The cancelled race is a one-line row, not a card, and the past list is empty.
    expect(articleNames()).toEqual(["2026 JTBC 서울마라톤", "공원 겨울 마라톤"]);
    expect(screen.queryByText(/지난 대회/)).not.toBeInTheDocument();
  });

  test("예정된 통제 대회가 있으면 안내 없이 맨 위에 두고, 지난 대회는 접힌 목록에 넣는다", () => {
    const pastRace: ScheduledRace = { ...parkRace, id: "past-run", name: "지난 가을 마라톤", date: "2026-10-01" };
    const upcomingJtbc: ScheduledRace = { ...jtbc, date: "2026-12-20" };
    render(
      <MarathonApp
        races={races}
        schedule={{ checkedOn: "2026-12-10", sources: [], races: [pastRace, parkRace, upcomingJtbc] }}
        today="2026-12-10"
      />
    );

    expect(screen.queryByText(/가장 최근에 열린 대회로/)).not.toBeInTheDocument();
    expect(articleNames()).toEqual(["2026 JTBC 서울마라톤", "공원 겨울 마라톤", "지난 가을 마라톤"]);
    const pastList = screen.getByText("지난 대회 (1)").closest("details")!;
    expect(pastList).not.toHaveAttribute("open");
    expect(within(pastList).getByRole("article", { name: "지난 가을 마라톤" })).toBeInTheDocument();
  });

  test("통제가 없는 대회도 시간, 장소, 공식 페이지를 보여준다", () => {
    renderApp();
    const park = card("공원 겨울 마라톤");

    expect(within(park).getByText("2026년 12월 13일 (일) · 08:00 출발")).toBeInTheDocument();
    expect(within(park).getByText("상암 월드컵공원 평화광장")).toBeInTheDocument();
    expect(within(park).getByText("하프 · 10km")).toBeInTheDocument();
    expect(within(park).getByText("도로 통제 없음 (공원·하천변 코스)")).toBeInTheDocument();
    expect(within(park).queryByRole("button", { name: "통제 구간 보기" })).not.toBeInTheDocument();
    const link = within(park).getByRole("link", { name: "주최 측 공식 안내" });
    expect(link).toHaveAttribute("href", "https://example.com/park-run");
    expect(link).toHaveAttribute("target", "_blank");
  });

  test("지난 대회에는 종료 표시와 코스별 통제 시간을 보여준다", () => {
    renderApp();
    const race = card("2026 JTBC 서울마라톤");

    expect(within(race).getByText("종료")).toBeInTheDocument();
    expect(within(race).getByText("도로 통제 있음")).toBeInTheDocument();
    expect(within(race).getByText("통제 07:20–13:54")).toBeInTheDocument();
    expect(within(race).getByText("통제 05:00–11:00")).toBeInTheDocument();
    expect(within(race).getByRole("link", { name: "주최 측 공식 안내" })).toHaveAttribute("href", "https://marathon.jtbc.com/65");
  });

  test("취소된 대회는 접힌 목록에 날짜, 이름, 취소 공지 링크만 한 줄로 보여준다", () => {
    renderApp();
    const list = screen.getByText("취소된 대회 (1)").closest("details")!;

    expect(list).not.toHaveAttribute("open");
    const row = within(list).getByText("취소된 겨울 마라톤").closest("li")!;
    expect(within(row).getByText("12/20 (일)")).toBeInTheDocument();
    expect(within(row).queryByText("상암 월드컵공원")).not.toBeInTheDocument();
    expect(within(row).getByRole("link", { name: "취소 공지" })).toHaveAttribute("href", "https://example.com/cancelled");
  });

  test("다가오는 대회에는 남은 날수를, 대회 당일에는 오늘 표시를 보여준다", () => {
    renderApp();
    expect(within(card("공원 겨울 마라톤")).getByText("D-3")).toBeInTheDocument();
    cleanup();

    renderApp("2026-12-13");
    expect(within(card("공원 겨울 마라톤")).getByText("오늘")).toBeInTheDocument();
  });
});

describe("통제 구간 펼치기와 접기", () => {
  test("같은 버튼을 다시 누르면 통제 정보와 길찾기가 접힌다", () => {
    renderApp();
    const race = card("2026 JTBC 서울마라톤");

    fireEvent.click(within(race).getByRole("button", { name: "통제 구간 보기" }));
    expect(screen.getByRole("heading", { name: "시각별 통제" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "통제 구간 피해 가기" })).toBeInTheDocument();

    const collapse = within(card("2026 JTBC 서울마라톤")).getByRole("button", { name: "통제 구간 접기" });
    expect(collapse).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(collapse);

    expect(screen.queryByRole("heading", { name: "시각별 통제" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "통제 구간 피해 가기" })).not.toBeInTheDocument();
    expect(within(card("2026 JTBC 서울마라톤")).getByRole("button", { name: "통제 구간 보기" })).toHaveAttribute("aria-expanded", "false");
  });
});

describe("대회 코스 보기", () => {
  const bamseom = schedule.races.find((r) => r.id === "bamseom-2026-12")!;

  function renderWithCourse() {
    render(<MarathonApp races={races} schedule={{ checkedOn: "2026-12-10", sources: [], races: [jtbc, bamseom] }} today="2026-12-10" />);
  }

  test("코스가 있는 대회만 코스 보기 버튼을 보여준다", () => {
    renderWithCourse();
    expect(within(card("제5회 밤섬마라톤")).getByRole("button", { name: "코스 보기" })).toBeInTheDocument();
    expect(within(card("2026 JTBC 서울마라톤")).queryByRole("button", { name: "코스 보기" })).not.toBeInTheDocument();
  });

  test("코스 보기를 누르면 종목별 반환점을 보여주고, 다시 누르면 접힌다", () => {
    renderWithCourse();
    const race = card("제5회 밤섬마라톤");

    fireEvent.click(within(race).getByRole("button", { name: "코스 보기" }));
    expect(screen.getByRole("heading", { name: "대회 코스" })).toBeInTheDocument();
    expect(screen.getByText("상암교 하부 반환")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "공식 코스 안내" })).toHaveAttribute("href", "http://bamseom.com/info/course.asp");

    fireEvent.click(screen.getByRole("button", { name: "하프" }));
    expect(screen.getByText("노을공원길 1차 반환")).toBeInTheDocument();
    expect(screen.getByText("사천교 하부 2차 반환")).toBeInTheDocument();
    expect(screen.queryByText("상암교 하부 반환")).not.toBeInTheDocument();

    fireEvent.click(within(card("제5회 밤섬마라톤")).getByRole("button", { name: "코스 접기" }));
    expect(screen.queryByRole("heading", { name: "대회 코스" })).not.toBeInTheDocument();
  });

  test("대회를 펼치면 그 대회만 남고, 전체 일정 보기를 누르면 목록으로 돌아온다", () => {
    renderWithCourse();
    fireEvent.click(within(card("제5회 밤섬마라톤")).getByRole("button", { name: "코스 보기" }));

    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.queryByRole("article", { name: "2026 JTBC 서울마라톤" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "전체 일정 보기" }));
    expect(screen.getAllByRole("article")).toHaveLength(2);
    expect(screen.queryByRole("heading", { name: "대회 코스" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "전체 일정 보기" })).not.toBeInTheDocument();
  });
});
