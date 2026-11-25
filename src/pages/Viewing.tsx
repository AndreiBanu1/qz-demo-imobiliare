import ViewingForm from "@/components/ViewingForm";
import { PageTitle } from "@/components/chrome";

export default function Viewing() {
  return (
    <>
      <PageTitle title="Programează o vizionare">
        <p>
          Alege apartamentul, ziua și intervalul. Formularul e demonstrativ: cererea se păstrează 30 de zile și nu ajunge la nicio echipă de vânzări.
        </p>
      </PageTitle>
      <div className="mx-auto max-w-3xl px-4">
        <div className="card p-5 md:p-8">
          <ViewingForm />
        </div>
      </div>
    </>
  );
}
