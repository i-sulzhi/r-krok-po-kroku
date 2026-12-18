# Laboratorium 4: pobiera stenogram Sejmu z 20 grudnia 2023 (139 małych stron)
# i zapisuje tabelę wypowiedzi sejm_mowy.csv. Uruchom RAZ w konsoli, w folderze
# z plikiem lab4_Nazwisko.Rmd: source("pobierz_mowy.R"). Trwa około 4 minut, bo między
# stronami czeka sekundę, żeby nie obciążać serwera. Gdy się przerwie, uruchom ponownie:
# pobierze tylko to, czego jeszcze nie ma. Potrzebne pakiety: rvest, dplyr, stringr, readr.

library(rvest)
library(dplyr)
library(stringr)
library(readr)

adres <- "https://api.sejm.gov.pl/sejm/term10/proceedings/1/2023-12-20/transcripts/"
dir.create("sejm", showWarnings = FALSE)

for (nr in 0:138) {
  plik <- file.path("sejm", sprintf("%03d.html", nr))
  if (file.exists(plik)) next
  roboczy <- paste0(plik, ".tmp")
  download.file(paste0(adres, nr), roboczy, mode = "wb", quiet = TRUE)
  file.rename(roboczy, plik)
  # Progress every 20 pages: the download takes a few minutes.
  if (nr %% 20 == 0) cat("Pobrano stronę", nr, "z 138\n")
  Sys.sleep(1)
}

# One page = one speech: speaker, agenda item, text. Lines of the chair (Marszałek,
# Wicemarszałek) inside a speech and remarks in brackets, e.g. (Oklaski), are removed.
czytaj <- function(plik) {
  strona <- read_html(plik, encoding = "UTF-8")
  akapity <- str_squish(html_text2(html_elements(strona, "p:not(.punkt-tytul)")))
  etykieta <- str_detect(akapity, "^(Marszałek|Wicemarszałek|Poseł|Minister)[^.!?]*:$")
  kto <- c("", akapity[etykieta])[cumsum(etykieta) + 1]
  marszalek <- str_detect(kto, "^(Marszałek|Wicemarszałek)")
  data.frame(
    plik = basename(plik),
    mowca = html_text2(html_element(strona, "h2.mowca")),
    punkt = html_text2(html_element(strona, "p.punkt-tytul")),
    wlasny = paste(akapity[!etykieta & !marszalek], collapse = " ")
  )
}

pliki <- list.files("sejm", pattern = "html$", full.names = TRUE)
mowy <- bind_rows(lapply(pliki, czytaj)) |>
  filter(!is.na(mowca), punkt != "", !str_detect(mowca, "niewygłoszony")) |>
  mutate(tekst = str_squish(str_remove_all(wlasny, "\\([^)]*\\)")),
         slowa = str_count(tekst, "\\S+")) |>
  select(plik, mowca, punkt, tekst, slowa)
write_csv(mowy, "sejm_mowy.csv")

cat("Gotowe. Stron:", length(pliki), "; wypowiedzi w sejm_mowy.csv:", nrow(mowy), "\n")
