import { useState } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ActionMenu,
  Checkbox,
  ChoiceChips,
  ColorPicker,
  ControlsHost,
  ControlTooltipLayer,
  DateField,
  Disclosure,
  FileDropzone,
  FileErrorCallout,
  FileInspectCard,
  FileReadyLine,
  NumberStepper,
  QuietHoursField,
  RadioGroup,
  RangeSlider,
  Select,
  TimeField,
  alertDialog,
  confirmDialog,
  dismissAllDialogs,
  promptDialog,
  tooltipProps,
} from "./index";

afterEach(() => {
  dismissAllDialogs();
});

function SelectHarness({ searchable = false }: { searchable?: boolean }) {
  const [value, setValue] = useState("15");
  return (
    <Select
      label="Sync interval"
      value={value}
      onChange={(event) => setValue(event.target.value)}
      searchable={searchable}
    >
      <option value="5">Every 5 minutes</option>
      <option value="10">Every 10 minutes</option>
      <option value="15">Every 15 minutes</option>
      <option value="30">Every 30 minutes</option>
    </Select>
  );
}

describe("Select", () => {
  it("opens with selected state, supports keyboard navigation and type-ahead", async () => {
    const user = userEvent.setup();
    render(<SelectHarness />);
    const trigger = screen.getByRole("combobox", { name: "Sync interval" });
    expect(trigger).toHaveTextContent("Every 15 minutes");
    await user.click(trigger);
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Every 15 minutes" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await user.keyboard("{ArrowDown}{Enter}");
    expect(trigger).toHaveTextContent("Every 30 minutes");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    await user.click(trigger);
    await user.keyboard("every 5");
    await user.keyboard("{Enter}");
    expect(trigger).toHaveTextContent("Every 5 minutes");
  });

  it("filters searchable options and keeps focus in the search field", async () => {
    const user = userEvent.setup();
    render(
      <Select
        label="Student"
        defaultValue="1"
        searchable
        options={[
          { value: "1", label: "Ananya Rao", description: "ananya.rao@pesu.pulse" },
          { value: "2", label: "Ananya Sharma", description: "ananya.sharma@pesu.pulse" },
          { value: "3", label: "Arjun Dev", description: "arjun.dev@pesu.pulse" },
          { value: "4", label: "Meera Nair", description: "meera.nair@pesu.pulse" },
        ]}
      />,
    );
    await user.click(screen.getByRole("combobox", { name: "Student" }));
    const search = screen.getByRole("textbox", { name: "Search options" });
    expect(search).toHaveFocus();
    await user.keyboard("an");
    expect(screen.getByText("2 of 4")).toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: /Ananya Sharma/ }));
    expect(screen.getByRole("combobox", { name: "Student" })).toHaveTextContent(
      "Ananya Sharma",
    );
  });

  it("uses the bottom sheet presentation when requested", async () => {
    const user = userEvent.setup();
    render(
      <Select
        label="Sync interval"
        defaultValue="15"
        presentation="sheet"
        sheetTitle="Sync interval"
        sheetSubtitle="How often PULSE checks for changes"
      >
        <option value="5">Every 5 minutes</option>
        <option value="15">Every 15 minutes</option>
        <option value="30">Every 30 minutes</option>
      </Select>,
    );
    await user.click(screen.getByRole("combobox", { name: "Sync interval" }));
    const dialog = document.querySelector("dialog.ctl-sheet-dialog") as HTMLDialogElement;
    expect(dialog.hasAttribute("open")).toBe(true);
    expect(screen.getByText("Sync interval", { selector: ".ctl-sheet__title" })).toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: "Every 30 minutes" }));
    expect(dialog.hasAttribute("open")).toBe(false);
    expect(screen.getByRole("combobox", { name: "Sync interval" })).toHaveTextContent(
      "Every 30 minutes",
    );
  });

  it("disables the trigger when disabled", () => {
    render(
      <Select label="Photo visibility" disabled defaultValue="section">
        <option value="section">Only my section</option>
      </Select>,
    );
    expect(screen.getByRole("combobox", { name: "Photo visibility" })).toBeDisabled();
  });
});

function DialogHarness() {
  const [result, setResult] = useState("idle");
  return (
    <>
      <ControlsHost />
      <button
        type="button"
        onClick={() =>
          void confirmDialog({
            title: "Delete this deck?",
            subtitle: "Operating Systems · 42 cards",
            callout: { title: "This cannot be undone.", tone: "danger" },
            tone: "danger",
            confirmVariant: "danger",
            confirmLabel: "Delete deck",
          }).then((value) => setResult(value ? "confirmed" : "cancelled"))
        }
      >
        Ask confirm
      </button>
      <button
        type="button"
        onClick={() =>
          void promptDialog({
            title: "Reason?",
            label: "AUDIT NOTE",
            defaultValue: "Reviewed by moderation",
            confirmLabel: "Save",
          }).then((value) => setResult(value ?? "null"))
        }
      >
        Ask prompt
      </button>
      <button
        type="button"
        onClick={() =>
          void alertDialog({
            title: "Notice published",
            body: "Everyone can see it now.",
            primaryLabel: "Done",
            secondaryLabel: "View notice",
          }).then((value) => setResult(value))
        }
      >
        Ask alert
      </button>
      <p role="status">{result}</p>
    </>
  );
}

describe("control dialogs", () => {
  it("focuses Cancel, cancels on Escape and confirms", async () => {
    const user = userEvent.setup();
    render(<DialogHarness />);
    await user.click(screen.getByRole("button", { name: "Ask confirm" }));
    const dialog = document.querySelector("dialog.ctl-dialog[open]") as HTMLDialogElement;
    expect(dialog).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Delete this deck?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("cancelled"));

    await user.click(screen.getByRole("button", { name: "Ask confirm" }));
    await user.click(screen.getByRole("button", { name: "Delete deck" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("confirmed"));
  });

  it("returns prompt values on Enter and supports alert secondary action", async () => {
    const user = userEvent.setup();
    render(<DialogHarness />);
    await user.click(screen.getByRole("button", { name: "Ask prompt" }));
    const input = screen.getByRole("textbox");
    expect(input).toHaveValue("Reviewed by moderation");
    await user.clear(input);
    await user.type(input, "Looks fine{Enter}");
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Looks fine"));

    await user.click(screen.getByRole("button", { name: "Ask alert" }));
    await user.click(screen.getByRole("button", { name: "View notice" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("secondary"));
  });
});

function DateHarness() {
  const [value, setValue] = useState("2027-04-30");
  return (
    <DateField
      label="Semester end date"
      value={value}
      onChange={(event) => setValue(event.target.value)}
    />
  );
}

describe("DateField and TimeField", () => {
  it("selects a day, navigates months with the keyboard and clears", async () => {
    const user = userEvent.setup();
    render(<DateHarness />);
    const trigger = screen.getByRole("button", { name: "Semester end date" });
    await user.click(trigger);
    expect(screen.getByText("April 2027", { selector: ".ctl-cal__month" })).toBeInTheDocument();
    await user.click(screen.getByRole("gridcell", { name: /15 April 2027/ }));
    expect(trigger).toHaveTextContent("15 Apr 2027");

    await user.click(trigger);
    expect(document.activeElement?.getAttribute("aria-label")).toContain("15 April 2027");
    await user.keyboard("{ArrowRight}");
    expect(document.activeElement?.getAttribute("aria-label")).toContain("16 April 2027");
    await user.keyboard("{PageDown}");
    expect(screen.getByText("May 2027", { selector: ".ctl-cal__month" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Today" }));
    expect(trigger).not.toHaveTextContent("16 Apr 2027");

    await user.click(trigger);
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(trigger).toHaveTextContent("Pick a date");
  });

  it("commits hour and minute selections and validates paired quiet hours", async () => {
    const user = userEvent.setup();
    function Wrapper() {
      const [time, setTime] = useState("08:00");
      const [start, setStart] = useState("22:00");
      const [end, setEnd] = useState("22:00");
      return (
        <>
          <TimeField
            label="Delivery time"
            value={time}
            onChange={(event) => setTime(event.target.value)}
            suffix="IST"
          />
          <QuietHoursField
            start={start}
            end={end}
            onStartChange={(event) => setStart(event.target.value)}
            onEndChange={(event) => setEnd(event.target.value)}
          />
          <span data-testid="values">{`${time}|${start}|${end}`}</span>
        </>
      );
    }
    render(<Wrapper />);
    const timeTrigger = screen.getByRole("button", { name: "Delivery time" });
    await user.click(timeTrigger);
    await user.click(
      within(screen.getByRole("listbox", { name: "Hour" })).getByRole("option", {
        name: "09",
      }),
    );
    await user.click(
      within(screen.getByRole("listbox", { name: "Minute" })).getByRole("option", {
        name: "30",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(timeTrigger).toHaveTextContent("09:30");
    expect(timeTrigger).toHaveTextContent("· IST");

    expect(
      screen.getByText("Quiet hours can't start and end at the same time."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Quiet until" }));
    await user.click(
      within(screen.getByRole("listbox", { name: "Hour" })).getByRole("option", {
        name: "07",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(
      screen.queryByText("Quiet hours can't start and end at the same time."),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId("values")).toHaveTextContent("09:30|22:00|07:00");
  });
});

describe("NumberStepper, RangeSlider and choice controls", () => {
  it("steps, clamps and disables at limits", async () => {
    const user = userEvent.setup();
    function Wrapper() {
      const [uses, setUses] = useState(25);
      return (
        <>
          <NumberStepper
            label="Uses"
            value={uses}
            onChange={setUses}
            min={1}
            max={500}
            helper="Between 1 and 500"
          />
          <NumberStepper
            label="XP"
            value={500}
            onChange={() => undefined}
            min={0}
            max={500}
            suffix="award"
          />
          <NumberStepper
            label="Cards"
            value={1}
            onChange={() => undefined}
            min={1}
            error="At least 1 card per day."
          />
        </>
      );
    }
    render(<Wrapper />);
    await user.click(screen.getByRole("button", { name: "Increase Uses" }));
    expect(screen.getByRole("textbox", { name: "Uses" })).toHaveValue("26");
    await user.click(screen.getByRole("button", { name: "Decrease Uses" }));
    expect(screen.getByRole("textbox", { name: "Uses" })).toHaveValue("25");
    const input = screen.getByRole("textbox", { name: "Uses" });
    input.focus();
    await user.keyboard("{ArrowUp}");
    expect(input).toHaveValue("26");
    await user.keyboard("{Shift>}{ArrowUp}{/Shift}");
    expect(input).toHaveValue("36");
    expect(screen.getByRole("button", { name: "Increase XP" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Decrease Cards" })).toBeDisabled();
    expect(screen.getByText("At least 1 card per day.")).toBeInTheDocument();
  });

  it("updates ranges, checkboxes, radios and chips", async () => {
    const user = userEvent.setup();
    function Wrapper() {
      const [range, setRange] = useState(50);
      const [checked, setChecked] = useState(false);
      const [radio, setRadio] = useState("section");
      const [chip, setChip] = useState("this");
      return (
        <>
          <RangeSlider
            label="Target attendance"
            valueLabel={`${range}%`}
            value={range}
            onChange={setRange}
            ariaLabel="Target percentage"
          />
          <Checkbox
            checked={checked}
            onChange={setChecked}
            label="Pin to top"
            description="Keep above the feed."
          />
          <Checkbox
            checked={false}
            indeterminate
            onChange={() => undefined}
            label="Select all"
          />
          <Checkbox checked={false} disabled onChange={() => undefined} label="Locked" />
          <RadioGroup
            name="visibility"
            label="Photo visibility"
            value={radio}
            onChange={setRadio}
            options={[
              { value: "section", label: "Only my section" },
              { value: "course", label: "My course" },
            ]}
          />
          <ChoiceChips
            name="poll"
            value={chip}
            onChange={setChip}
            options={[
              { value: "this", label: "This" },
              { value: "that", label: "That" },
            ]}
          />
        </>
      );
    }
    render(<Wrapper />);
    fireEvent.change(screen.getByRole("slider", { name: "Target percentage" }), {
      target: { value: "75" },
    });
    expect(screen.getByText("75%")).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: /Pin to top/ }));
    expect(screen.getByRole("checkbox", { name: /Pin to top/ })).toBeChecked();
    const indeterminate = screen.getByRole("checkbox", { name: /Select all/ }) as HTMLInputElement;
    expect(indeterminate.indeterminate).toBe(true);
    expect(screen.getByRole("checkbox", { name: /Locked/ })).toBeDisabled();
    await user.click(screen.getByRole("radio", { name: "My course" }));
    expect(screen.getByRole("radio", { name: "My course" })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: "That" }));
    expect(screen.getByRole("radio", { name: "That" })).toBeChecked();
  });
});

describe("Disclosure, ActionMenu and file/colour controls", () => {
  it("toggles disclosures and runs action menu items from the keyboard", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      <>
        <Disclosure title="Why is my attendance different?">
          <p>Because classes are synced.</p>
        </Disclosure>
        <ActionMenu
          ariaLabel="More actions"
          items={[
            { label: "Members", onSelect },
            { label: "Delete club", onSelect: vi.fn(), variant: "danger" },
          ]}
        />
      </>,
    );
    const summary = screen.getByRole("button", {
      name: "Why is my attendance different?",
    });
    expect(summary).toHaveAttribute("aria-expanded", "false");
    await user.click(summary);
    expect(summary).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Because classes are synced.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "More actions" }));
    expect(screen.getByRole("menu")).toBeInTheDocument();
    const members = screen.getByRole("menuitem", { name: "Members" });
    expect(members).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("handles files and colour picking", async () => {
    const user = userEvent.setup();
    const onFile = vi.fn();
    const onApply = vi.fn();
    render(
      <>
        <FileDropzone
          inputId="test-file"
          inputLabel="Import deck file"
          onFile={onFile}
          formats=".apkg · .csv"
        />
        <FileInspectCard name="deck.apkg" meta="2.4 MB" progress={64} />
        <FileErrorCallout title="Unsupported deck" body="Use .apkg or .csv." />
        <FileReadyLine>Ready to import · 214 cards</FileReadyLine>
        <ColorPicker
          color="#3A2A47"
          color2="#141B26"
          showEnd
          onApply={onApply}
          ariaLabel="Wallpaper colours"
        />
      </>,
    );
    const file = new File(["cards"], "deck.apkg");
    await user.upload(screen.getByLabelText("Import deck file"), file);
    expect(onFile).toHaveBeenCalledWith(file);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "64");
    expect(screen.getByRole("alert")).toHaveTextContent("Unsupported deck");

    await user.click(screen.getByRole("button", { name: "Wallpaper colours" }));
    await user.clear(screen.getByLabelText("Start colour hex"));
    await user.type(screen.getByLabelText("Start colour hex"), "12");
    expect(screen.getByRole("button", { name: "Apply colour" })).toBeDisabled();
    await user.clear(screen.getByLabelText("Start colour hex"));
    await user.type(screen.getByLabelText("Start colour hex"), "112233");
    await user.clear(screen.getByLabelText("End colour hex"));
    await user.type(screen.getByLabelText("End colour hex"), "445566");
    await user.click(screen.getByRole("button", { name: "Apply colour" }));
    expect(onApply).toHaveBeenCalledWith("#112233", "#445566");
  });
});

describe("ControlTooltipLayer", () => {
  it("opens after the hover delay, sets aria-describedby and dismisses on Esc", async () => {
    render(
      <MemoryRouter>
        <ControlTooltipLayer />
        <button type="button" data-tooltip="Enable notifications">
          Bell
        </button>
      </MemoryRouter>,
    );
    const trigger = screen.getByRole("button", { name: "Bell" });
    fireEvent.pointerOver(trigger);
    await new Promise((resolve) => setTimeout(resolve, 120));
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    await waitFor(
      () => expect(screen.getByRole("tooltip")).toBeInTheDocument(),
      { timeout: 1200 },
    );
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip).toHaveTextContent("Enable notifications");
    expect(trigger).toHaveAttribute("aria-describedby", tooltip.id);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(trigger).not.toHaveAttribute("aria-describedby");

    fireEvent.pointerOut(trigger, { relatedTarget: document.body });
    fireEvent.pointerOver(trigger);
    await waitFor(
      () => expect(screen.getByRole("tooltip")).toBeInTheDocument(),
      { timeout: 1200 },
    );
    fireEvent.pointerOut(trigger, { relatedTarget: document.body });
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("renders shortcut keycaps and rich title/body variants", async () => {
    render(
      <MemoryRouter>
        <ControlTooltipLayer />
        <button
          type="button"
          aria-label="Search"
          {...tooltipProps("Search", {
            variant: "shortcut",
            shortcut: ["⌘K", "Ctrl K"],
          })}
        >
          Search
        </button>
        <button
          type="button"
          aria-label="Streak"
          {...tooltipProps("Consecutive active days.", {
            variant: "rich",
            title: "Study streak",
          })}
        >
          Streak
        </button>
      </MemoryRouter>,
    );
    fireEvent.pointerOver(screen.getByRole("button", { name: "Search" }));
    await waitFor(
      () => expect(screen.getByRole("tooltip")).toBeInTheDocument(),
      { timeout: 1200 },
    );
    expect(screen.getByRole("tooltip")).toHaveTextContent("Search⌘KCtrl K");
    fireEvent.pointerOut(screen.getByRole("button", { name: "Search" }), {
      relatedTarget: document.body,
    });

    fireEvent.pointerOver(screen.getByRole("button", { name: "Streak" }));
    await waitFor(
      () => expect(screen.getByRole("tooltip")).toHaveClass("ctl-tooltip--rich"),
      { timeout: 1200 },
    );
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip).toHaveTextContent("Study streak");
    expect(tooltip).toHaveTextContent("Consecutive active days.");
  });
});
