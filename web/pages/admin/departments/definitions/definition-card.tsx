import { ReactNode } from "react";
import { Button, Card, Heading, HStack } from "@chakra-ui/react";

interface DefinitionCardProps {
  title: ReactNode
  removeLabel: ReactNode
  onRemove: () => void
  children: ReactNode
}

// one type or one parameter
export function DefinitionCard({ title, removeLabel, onRemove, children }: DefinitionCardProps) {
  return (
    <Card.Root size="sm">
      <Card.Header>
        <HStack justify="space-between">
          <Heading as="h3" size="sm">{title}</Heading>
          <Button size="xs" variant="ghost" colorPalette="red" onClick={onRemove}>{removeLabel}</Button>
        </HStack>
      </Card.Header>
      <Card.Body>{children}</Card.Body>
    </Card.Root>
  )
}
