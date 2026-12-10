"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";

export type PickedPlace = { name: string; address?: string; point: [number, number] };

type Place = { id: string; name: string; address: string; lng: number; lat: number };

type Props = {
  id: string;
  label: string;
  value: PickedPlace | null;
  picking: boolean;
  onChange: (place: PickedPlace | null) => void;
  onPickOnMap: (active: boolean) => void;
};

export function PlacePicker({ id, label, value, picking, onChange, onPickOnMap }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function search(event: React.FormEvent) {
    event.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/places?q=${encodeURIComponent(query.trim())}`);
      const json = await res.json();
      if (!res.ok) {
        setResults(null);
        setError(json.error ?? "장소를 검색하지 못했습니다.");
      } else {
        setResults(json.places);
      }
    } catch {
      setResults(null);
      setError("장소를 검색하지 못했습니다. 네트워크 연결을 확인해 주세요.");
    } finally {
      setLoading(false);
    }
  }

  function choose(place: Place) {
    onChange({ name: place.name, address: place.address, point: [place.lng, place.lat] });
    setResults(null);
    setQuery("");
  }

  if (value) {
    return (
      <Field>
        <FieldLabel>{label}</FieldLabel>
        <Item variant="outline" size="sm">
          <ItemContent>
            <ItemTitle>{value.name}</ItemTitle>
            {value.address && <ItemDescription>{value.address}</ItemDescription>}
          </ItemContent>
          <ItemActions>
            <Button variant="ghost" size="sm" onClick={() => onChange(null)}>
              변경
            </Button>
          </ItemActions>
        </Item>
      </Field>
    );
  }

  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <form onSubmit={search} className="flex flex-col gap-2">
        <InputGroup>
          <InputGroupInput
            id={id}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="장소 이름 (예: 건대입구역)"
            aria-invalid={error ? true : undefined}
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton type="submit" disabled={loading || !query.trim()}>
              {loading && <Spinner data-icon="inline-start" />}
              검색
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
        <Button
          type="button"
          variant={picking ? "default" : "outline"}
          size="sm"
          aria-pressed={picking}
          onClick={() => onPickOnMap(!picking)}
        >
          {picking ? "지도에서 고르는 중 (취소)" : "지도에서 고르기"}
        </Button>
      </form>
      {error && <FieldError>{error}</FieldError>}
      {results && results.length === 0 && (
        <p className="text-sm text-muted-foreground">검색 결과가 없습니다. 다른 이름으로 찾아보세요.</p>
      )}
      {results && results.length > 0 && (
        <ItemGroup aria-label={`${label} 검색 결과`}>
          {results.map((place) => (
            <Item
              key={place.id}
              size="xs"
              render={<button type="button" onClick={() => choose(place)} />}
              className="text-left hover:bg-muted"
            >
              <ItemContent>
                <ItemTitle>{place.name}</ItemTitle>
                <ItemDescription>{place.address}</ItemDescription>
              </ItemContent>
            </Item>
          ))}
        </ItemGroup>
      )}
    </Field>
  );
}
