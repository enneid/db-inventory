// The only file to import from outside: "app-components/form". Files with _ are internal.

// Form builds the object from the inputs inside; required and validate stop it from being sent.
//
//   <Form onSubmit={(values: Person) => save(values)}>
//     <FormText required name="name" label={<Trans>Name</Trans>} maxLength={50} />
//     <FormText name="address.city" label={<Trans>City</Trans>} />     // { address: { city } }
//     <input name="note" />                                            // plain inputs work too
//     <Button type="submit"><Trans>Save</Trans></Button>
//   </Form>
//
// transform changes the whole object, validate returns errors by the names of the inputs:
//
//   <Form
//     transform={(raw: RawPassword) => ({ password: raw.password, isSame: raw.password === raw.repeat })}
//     validate={({ isSame }) => ({ repeat: isSame ? undefined : msg`Passwords differ` })}
//     onSubmit={({ password }) => save(password)}
//   >
//
// defaultValue is what the form starts with, in the form that onSubmit gets; the inputs take their values from it by their
// names, also in groups and arrays. defaultValue of an input goes first. null gives an empty input.
//
//   <Form defaultValue={person} onSubmit={(values: Person) => save(values)}>
//     <FormText name="name" label="Name" />
//     <FormText name="address.city" label="City" />
//   </Form>
//
// parse is the opposite of transform, for Form, FormGroup, FormArray and each input. When they change the type, write the type
// of the argument of transform, because tsc takes the other one from its result.
//
//   <FormNumber name="price" label="Price" defaultValue={250} transform={(value) => value === null ? null : value * 100} parse={(cents) => cents / 100} />   // 2.5
//   <FormTags name="sizes" label="Sizes" defaultValue="S,M" transform={(tags: string[]) => tags.join(",")} parse={(text) => text ? text.split(",") : []} />
//
// parse is not called for null, but transform gets what an empty input gives: null from a number, "" from a text, [] from tags.
//
// disabled (also of a group and an array) is only for the user: the value is sent, and required and validate work as always,
// with a text under the input. What should not be checked then is up to the page: required={!isLocked}.
//
// Errors found by the API go to the same places; make a new object only for a new answer:
//
//   const errors = useMemo(() => ({ code: msg`Already used` }), [error])
//   <Form errors={errors} onSubmit={save}>
export { Form } from "./form";
export type { FormErrors } from "./_form-context";

// Inputs. All of them have: name, label, help, required, disabled, error, value or defaultValue, onChange, changeOn,
// transform, parse, validate.
//
//   <FormText name="code" label="Code" transform={(text) => text.trim()} suggestions={["CEDAR", "BEECH"]} />
//   <FormText name="password" label="Password" type="password" />
//   <FormText compact name="search" label="Search" placeholder="Search" />   // small, the label is hidden; also in FormSelect
//   <FormNumber name="amount" label="Amount" min={0} validate={(amount) => amount > 100 ? msg`Too much` : undefined} />
//   <FormCheckbox name="active" label="Active" defaultValue />
//   <FormSelect
//     name="department_id"
//     label="Department"
//     placeholder="No department"                                      // null
//     options={[{ value: 1, label: "Carpentry" }]}
//     onChange={(id) => setDepartment(id)}                             // a number, like in the options
//   />
//   <FormTags                                                           // ["CEDAR", "BEECH"], [] without tags
//     name="values"
//     label="Values"
//     sanitize={(text) => text.trim().toUpperCase()}                   // each new tag; the repeated ones are left out
//     validate={(values) => values.some((value) => value.length > 3) ? msg`Too long` : undefined}
//   />
export { FormCheckbox } from "./form-checkbox";
export { FormNumber } from "./form-number";
export { FormSelect, type SelectOption } from "./form-select";
export { FormTags } from "./form-tags";
export { FormText } from "./form-text";

// When onChange is called, for inputs, groups and arrays. A page can have a strategy of its own, a simple function.
// It is only about onChange: the errors are always shown at once, and the form is sent with the present values.
//
//   <FormText name="name" label="Name" changeOn={onLeave} onChange={rename} />                          // or after Enter
//   <FormSelect name="template" label="Template" options={TEMPLATES} changeOn={afterPause(150)} onChange={showPreview} />
//   <FormGroup name="model" changeOn={afterPause(300)} onlyValid onChange={setModel}>...</FormGroup>     // never a wrong value
//
// useChangeStrategy does the same for anything else, such as a preview of the option under the arrow, which is not the value yet:
//
//   const preview = useChangeStrategy(onPreview, afterPause(150))
//   <Options onHighlight={preview.change} onBlur={preview.leave} />
//
// With value from the page, set the state in onChange at once: a value that comes back later replaces what is typed meanwhile.
export { afterPause, immediately, onLeave, type ChangeActions, type ChangeSignal, type ChangeStrategy } from "./change-strategies";
export { useChangeStrategy, type ChangeStrategyControls } from "./use-change-strategy";

// A few inputs that give one value. The names inside are relative: "amount" is "price.amount" in the form.
//
//   <FormGroup
//     name="price"
//     label="Price"
//     transform={({ amount, currency }: RawMoney) => new Money(amount, currency)}
//     defaultValue={money}                                             // only when the form around does not give it
//     parse={(money) => ({ amount: money.amount, currency: money.currency })}
//     validate={(money) => ({ amount: money.amount > 0 ? undefined : msg`Must be positive` })}
//     onChange={(money) => setPrice(money)}                            // after any change inside
//   >
//     <FormNumber required name="amount" label="Amount" />
//     <FormSelect name="currency" label="Currency" options={CURRENCIES} />
//   </FormGroup>                                                       // { price: Money }
export { FormGroup } from "./form-group";

// value in place of defaultValue connects a group or an array with an object of the page, which is shown or changed also elsewhere:
//
//   const [model, setModel] = useState(product)
//   <FormGroup key={model.id} name="model" value={model} parse={toInputs} transform={toModel} changeOn={afterPause(300)} onlyValid onChange={setModel}>
//   <Preview model={model} />
//   <Button onClick={() => setModel({ ...model, price: 0 })}>For free</Button>                         // the price in the form changes too
//
// Only the inputs whose part of the object is different change, so it does not disturb typing in another one. form.reset() goes
// back to the present value. What is counted from other inputs belongs to onChange: setModel({ ...model, total: count(model) }).

// An array from repeated inputs. It only keeps the rows and reads them: the look, the buttons and the error are drawn inside.
//
//   <FormArray name="types" defaultValue={types}>
//     {({ rows, add, remove, move, error }) => (
//       <>
//         {rows.map(({ key, name }, index) => (
//           <FormGroup key={key} name={name}>                          // "0", in the form "types.0"
//             <FormText required name="code" label="Code" />           // starts with item.code
//             <Button onClick={() => remove(index)}>Remove</Button>
//             <Button onClick={() => move(index, index - 1)}>Up</Button>
//           </FormGroup>
//         ))}
//         {error && <Text>{t(error)}</Text>}                           // of the whole array, from validate: { "": msg`...` }
//         <Button onClick={() => add({ code: "" })}>Add</Button>
//       </>
//     )}
//   </FormArray>                                                       // { types: [{ code: "SW" }] }, [] without rows
//
// A row can be one input: <FormText key={key} name={name} label="Name" />                         // ["species", "woodsize"]
// A component around the array can call its actions with a ref; what is in the same view should take them from the function.
//
//   const types = useRef<FormArrayActions<Type>>(null)
//   <Button onClick={() => types.current.add({ code: "" })}>Add</Button>
//   <FormArray ref={types} name="types">...</FormArray>
//
// Always use key and name from the row. Buttons need type="button" (Button of Chakra has it).
// No plain <input type="radio"> in a row: when the row moves, two rows have the same name for a moment, and the browser unchecks one of them.
export { FormArray, type FormArrayActions, type FormArrayContent } from "./form-array";

// For a component that hides a part of the form (tabs, an accordion) and has to show it when there is an error inside.
// Only the errors from validate of Form and the groups; the ones of the inputs give the event invalid (onInvalidCapture).
//
//   const { names, attempt } = useFormErrors("address")
//   useEffect(() => { if (names.length) open() }, [attempt])           // each time the form is not sent
export { useFormErrors } from "./use-form-errors";

// What the surrounding group or form started with, after parse; for a component that shows it also outside the inputs.
//
//   const { city } = useFormDefault<Address>("address")
export { useFormDefault } from "./use-form-default";

// For own inputs. A control that is not an input keeps its value in useCustomValue, and FieldAnchor represents it in the form.
//
//   const NONE: Date[] = []
//
//   function FormDays<V = Date[]>({ name, label, help, required, disabled, error, ...props }: InputFieldProps & ValueProps<Date[], V>) {
//     const days = useCustomValue({ name, required, disabled, error, initial: NONE, ...props })
//     return (
//       <FormField label={label} help={help} required={required} disabled={disabled} error={days.error}>
//         <Calendar disabled={disabled} value={days.value} onSelect={days.change} onBlur={days.touch} />
//         <FieldAnchor {...days.anchorProps} />
//       </FormField>
//     )
//   }
//
// FormField alone adds a label, help and error to anything: <FormField label="Department"><Text>CA</Text></FormField>
export { FieldAnchor } from "./field-anchor";
export { FormField, FormFieldError, type FormFieldProps, type InputFieldProps } from "./form-field";
export { useCustomValue, type CustomValueOptions } from "./use-custom-value";
export type { ValueProps } from "./_field-value";
