import { Button, DataList, Heading, HStack, Spinner, Stack } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";
import { Link, useParams } from "react-router";
import { useCrud } from "app-components/crud-scope";
import { ErrorMessage } from "app-components/error-message";
import { EntryHistory } from "app-pages/entries";
import { UserModel } from "app-services/cruds/user-cruds";

function useUserShowPage() {
  const { id } = useParams()
  const { data: user, isPending, isLoadingError, error, refetch } = useCrud<UserModel>().useShow(id)
  return { user, isPending, error: isLoadingError ? error : null, retry: () => { void refetch() } }
}

export function UserShowPage() {
  const { user, isPending, error, retry } = useUserShowPage()

  if (isPending) return <Spinner />
  if (error) return <ErrorMessage error={error} onRetry={retry}><Trans>Could not load the user</Trans></ErrorMessage>
  return <UserDetails user={user} />
}

function UserDetails({ user }: { user: UserModel }) {
  return (
    <Stack as="section" gap="4" p="4">
      <Heading as="h2" size="lg">{user.username}</Heading>
      <DataList.Root orientation="horizontal">
        <DataList.Item>
          <DataList.ItemLabel><Trans>Username</Trans></DataList.ItemLabel>
          <DataList.ItemValue>{user.username}</DataList.ItemValue>
        </DataList.Item>
        <DataList.Item>
          <DataList.ItemLabel><Trans>Role</Trans></DataList.ItemLabel>
          <DataList.ItemValue>{user.role}</DataList.ItemValue>
        </DataList.Item>
        <DataList.Item>
          <DataList.ItemLabel><Trans>Department</Trans></DataList.ItemLabel>
          <DataList.ItemValue>{user.department_code ?? <Trans>No department</Trans>}</DataList.ItemValue>
        </DataList.Item>
      </DataList.Root>
      <HStack>
        <Button asChild size="sm"><Link to="edit"><Trans>Edit</Trans></Link></Button>
        <Button asChild size="sm" variant="outline"><Link to="password"><Trans>Change password</Trans></Link></Button>
        <Button asChild size="sm" variant="outline"><Link to=".."><Trans>Back to the list</Trans></Link></Button>
      </HStack>
      <EntryHistory params={{ user_id: user.id }} hide={["user"]} source={() => user.department_id ?? null} />
    </Stack>
  )
}
